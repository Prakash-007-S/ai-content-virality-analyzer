# Reflection

## What was easy
- Generating the premium UI components and achieving the glassmorphism dark-mode aesthetic using Tailwind CSS and Framer Motion. The structured atomic classes made styling rapid and painless.
- Setting up the Next.js project structure, layout architecture, and basic file upload event handlers.
- Organizing the final project structure to meet GitHub repository guidelines and submission formatting.

## What was difficult
- Bridging the Node.js frontend with the Python FastAPI backend and ensuring the media payload (especially large video files) transferred correctly without CORS or timeout errors.
- Extracting meaningful, real-time mathematical features (like motion energy, optical flow, and audio RMS) from uploaded media using OpenCV and Librosa.
- Overriding the untrained "dummy" ML weights to calculate and map extracted real-world metrics into dynamic, contextual virality scores (Hook, Pacing, Visuals).
- Managing Python environment dependencies (such as resolving `cv2` missing module errors) to ensure the local inference engine ran smoothly.

## What I learned
- How to successfully architect a separated full-stack application where a Next.js frontend securely proxies data to an isolated Python machine-learning microservice.
- Deepened my understanding of how social media algorithms analyze raw media properties (brightness, cuts, audio tempo) to predict human engagement and retention.
- The importance of fallback mechanisms (such as the heuristic scoring engine) when an ML model is offline or untrained.
- Best practices for maintaining meticulous AI usage logs, capturing screenshots, and writing comprehensive technical documentation for complex architectural decisions.
