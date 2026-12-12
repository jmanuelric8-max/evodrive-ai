/**
 * EvoDrive AI — Red Neuronal Multicapa y Mutación Genética desde cero
 */

class Layer {
  constructor(inputCount, outputCount) {
    this.inputs = new Float32Array(inputCount);
    this.outputs = new Float32Array(outputCount);
    this.biases = new Float32Array(outputCount);
    this.weights = Array.from({ length: inputCount }, () => new Float32Array(outputCount));
    this.#randomize();
  }

  #randomize() {
    for (let i = 0; i < this.weights.length; i++) {
      for (let j = 0; j < this.outputs.length; j++) {
        this.weights[i][j] = Math.random() * 2 - 1;
      }
    }
    for (let j = 0; j < this.biases.length; j++) {
      this.biases[j] = Math.random() * 2 - 1;
    }
  }

  feedForward(givenInputs) {
    for (let i = 0; i < this.inputs.length; i++) {
      this.inputs[i] = givenInputs[i];
    }

    for (let j = 0; j < this.outputs.length; j++) {
      let sum = this.biases[j];
      for (let i = 0; i < this.inputs.length; i++) {
        sum += this.inputs[i] * this.weights[i][j];
      }
      // Activación tangente hiperbólica (-1..1) para decisiones suaves
      this.outputs[j] = Math.tanh(sum);
    }

    return this.outputs;
  }

  clone() {
    const copy = new Layer(this.inputs.length, this.outputs.length);
    copy.biases.set(this.biases);
    for (let i = 0; i < this.weights.length; i++) {
      copy.weights[i].set(this.weights[i]);
    }
    return copy;
  }

  mutate(rate) {
    const lerp = (a, b, t) => a + (b - a) * t;
    for (let j = 0; j < this.biases.length; j++) {
      if (Math.random() < rate) {
        this.biases[j] = lerp(this.biases[j], Math.random() * 2 - 1, 0.35);
      }
    }
    for (let i = 0; i < this.weights.length; i++) {
      for (let j = 0; j < this.outputs.length; j++) {
        if (Math.random() < rate) {
          this.weights[i][j] = lerp(this.weights[i][j], Math.random() * 2 - 1, 0.35);
        }
      }
    }
  }
}

export class NeuralNetwork {
  constructor(neuronCounts = [5, 6, 4]) {
    this.levels = [];
    for (let i = 0; i < neuronCounts.length - 1; i++) {
      this.levels.push(new Layer(neuronCounts[i], neuronCounts[i + 1]));
    }
  }

  feedForward(inputs) {
    let outputs = this.levels[0].feedForward(inputs);
    for (let i = 1; i < this.levels.length; i++) {
      outputs = this.levels[i].feedForward(outputs);
    }
    return outputs;
  }

  clone() {
    const net = new NeuralNetwork([]);
    net.levels = this.levels.map((lvl) => lvl.clone());
    return net;
  }

  mutate(rate = 0.14) {
    for (const lvl of this.levels) {
      lvl.mutate(rate);
    }
  }

  toJSON() {
    return this.levels.map((lvl) => ({
      biases: [...lvl.biases],
      weights: lvl.weights.map((row) => [...row])
    }));
  }

  static fromJSON(data) {
    const net = new NeuralNetwork([]);
    net.levels = data.map((l) => {
      const layer = new Layer(l.weights.length, l.biases.length);
      layer.biases.set(l.biases);
      for (let i = 0; i < l.weights.length; i++) {
        layer.weights[i].set(l.weights[i]);
      }
      return layer;
    });
    return net;
  }
}