# EvoDrive AI — Genetic Neuroevolution Racing Simulator

**EvoDrive AI** es un simulador de vehículos autónomos en tiempo real construido con **Redes Neuronales Feed-Forward (5→6→4)** y **Algoritmos Genéticos** desde cero, sin frameworks de Machine Learning externos. Incluye visualización de activación neuronal en vivo, un diseñador de pistas interactivo y un modo de conducción manual para competir humano vs IA.

**Demo en vivo:** [https://jmanuelric8-max.github.io/evodrive-ai/](https://jmanuelric8-max.github.io/evodrive-ai/)

## ¿Para qué sirve este proyecto?

En sistemas autónomos del mundo real (vehículos autónomos, drones, robótica de almacén), codificar reglas fijas para cada curva o imprevisto es inviable.

**EvoDrive AI** demuestra de forma visual e intuitiva cómo una máquina aprende a resolver un problema físico complejo sin intervención humana:
- **Neuroevolución en vivo:** la Generación 1 choca de inmediato; en pocas generaciones, la selección natural y mutación producen pilotos perfectos.
- **Raycasting de 5 Sensores Láser:** cada vehículo mide distancias a los muros para alimentar la red neuronal en tiempo real.
- **Diseñador de Pistas Personalizado:** dibuja circuitos con curvas complejas con el mouse para comprobar si la IA es capaz de adaptarse a entornos imprevistos.
- **Modo Humano vs IA:** compite con `WASD` / Flechas contra los 40 vehículos entrenados.

## Aspectos Técnicos Destacados

- **Red Neuronal Propia (`js/neuralNet.js`):** Capas de pesos, sesgos y función de activación `tanh` implementadas con `Float32Array`.
- **Física y Sensores (`js/car.js`):** Intersección matemática de segmentos de línea para los 5 rayos láser y colisión de polígonos rotados.
- **Generador de Circuitos Catmull-Rom (`js/track.js`):** Suavizado de curvas cerradas y cálculo de normales para crear muros interiores, exteriores y checkpoints de progresión.

## Estructura del Proyecto

```text
evodrive-ai/
├── index.html
├── README.md
├── css/
│   └── styles.css
└── js/
    ├── neuralNet.js
    ├── track.js
    ├── car.js
    └── app.js