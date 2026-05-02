# Technical Decisions and System Architecture

## System Architecture (Frontend + Backend + AI Model)
The "Go Viral AI" Analyzer operates on a separated architecture:
1. **Frontend**: Built with Next.js (React) and Tailwind CSS. It is responsible for delivering the premium user experience, cinematic animations, and managing user media uploads.
2. **Backend Proxy**: Next.js API routes (`/api/analyze`) act as a secure proxy to format requests, handle fallback generation, and safely transmit media to the inference engine.
3. **AI Model (ML Microservice)**: Built with Python, FastAPI, and PyTorch. This isolated microservice loads the deep-learning model into memory and executes heavy feature extraction without blocking the Node.js frontend server.

## How Media is Processed
When a user uploads a media file:
1. The frontend transfers the payload via HTTP POST to the Next.js proxy.
2. The proxy routes it to the FastAPI inference server.
3. The inference server detects the media type (Image, Video, or Audio) and processes the bytes using OpenCV or Librosa.
4. Extracted features and tensors are passed through a hybrid CNN/Transformer PyTorch architecture to generate logits and probability distributions for virality tiers.

## How Virality Scoring Works
To ensure predictions are dynamic and contextual, the virality scores are mathematically derived from actual media characteristics:
- **Hook Score**: Heavily influenced by initial brightness, contrast, and visual saliency (for images), and motion energy + scene cut frequency (for video). For audio, RMS energy and initial tempo play a large factor.
- **Rhythmic Pacing**: Influenced by the speed of optical flow changes, scene cuts, and audio BPM.
- **Visual Hierarchy**: Based on compliance with the rule-of-thirds grid, subject brightness, and overall contrast.
- **Overall Score**: A weighted ensemble of the Hook (40%), Pacing (30%), Visual (20%), and SEO (10%) scores.

## Technologies Used and Why
- **Next.js & React**: Chosen for robust SSR support, fast page load speeds, and seamless integration of rich UI components (Framer Motion).
- **Tailwind CSS**: Allowed for rapid, atomic-level styling to achieve the precise "premium dark mode" aesthetic without writing bloated custom CSS.
- **FastAPI**: Selected for the ML backend because of its asynchronous performance, native Pydantic validation, and seamless compatibility with PyTorch payloads.
- **PyTorch**: The industry standard for deep learning; allowed for a custom, modular multimodal architecture capable of handling video, audio, and image tensors.

## Limitations
- Processing very large video files (over 200MB) can occasionally cause timeout issues on the frontend proxy due to the heavy optical flow computations required by the backend.
- The model's neural network weights are currently running in a heuristic fallback mode; it requires more fine-tuned datasets to provide mathematically verifiable predictive accuracy beyond visual metrics.
- Audio transcript sentiment analysis is basic and relies entirely on raw acoustic energy rather than natural language processing.

## Future Improvements
1. **Fine-Tuned Model Weights**: Train the checkpoint on a massive, tagged dataset of viral TikToks, Reels, and YouTube Shorts.
2. **Real-time WebSockets**: Upgrade the analysis protocol to stream processing updates and scores back to the UI in real-time, eliminating HTTP timeouts for large files.
3. **Enhanced NLP Sentiment Analysis**: Incorporate a dedicated NLP model (like BERT or Whisper) to transcribe and analyze audio content for emotional hooks.
