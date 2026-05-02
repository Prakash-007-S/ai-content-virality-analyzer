# AI Content Virality Analyzer

## Description
A web application that analyzes uploaded media (image, video, audio) to predict virality and generate insights. Built with a premium, animated UI and backed by a PyTorch-powered machine learning inference engine.

## Features
* **Virality score prediction**: Contextual overall scoring based on mathematical feature extraction.
* **Hook sequence analysis**: Evaluates the initial 3 seconds for motion energy, brightness, and audio peaks.
* **Rhythmic pacing analysis**: Analyzes optical flow changes, scene cut density, and audio BPM to determine algorithmic retention capability.
* **Visual hierarchy evaluation**: Determines visual pop based on rule-of-thirds grid compliance, contrast, and visual saliency.
* **Semantic SEO insights**: Fallback text interpretation identifying emotional triggers and curiosity gaps.
* **Caption generation**: Automatically generates suggested captions organized into viral, emotional, and curiosity-based protocols.

## Tech Stack
* **Frontend**: Next.js, React, Tailwind CSS, Framer Motion, GSAP, Lenis (Smooth Scrolling).
* **Backend**: Node.js (Next.js API proxy) handling file uploads and fallback Open AI generations.
* **AI System**: Python, FastAPI, PyTorch, OpenCV, Librosa. An isolated microservice that executes heavy mathematical feature extraction (motion energy, spectral centroid, etc.) to drive contextual heuristics and virality prediction models.

## How to Run

### 1. Start the Python ML Backend
1. Open a new terminal.
2. Navigate to the backend directory:
   ```bash
   cd virality_analyzer_with_server/virality_analyzer
   ```
3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the Inference Server:
   ```bash
   python -m uvicorn server:app --host 0.0.0.0 --port 8000 --reload
   ```

### 2. Start the Next.js Frontend
1. Open a second terminal window.
2. Navigate to the project root directory.
3. Install Node modules:
   ```bash
   npm install
   ```
4. Start the Next.js App:
   ```bash
   npm run dev
   ```

Go to `http://localhost:3000` in your browser. Upload your media and instantly view the analysis.

## Demo
[Watch the Demo Video on Loom](https://www.loom.com/share/784940c283d64f539288f32c11e43f02)
