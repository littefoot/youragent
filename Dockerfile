# --- Build Frontend Stage ---
FROM node:20-alpine AS frontend-builder
WORKDIR /app/web-ui
COPY web-ui/package*.json ./
RUN npm install
COPY web-ui/ ./
RUN npm run build

# --- Production Backend Stage ---
FROM python:3.11-slim
WORKDIR /app

# Install system dependencies (e.g. git and bash for coding)
RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    curl \
    bash \
    && rm -rf /var/lib/apt/lists/*

# Install python dependencies
COPY pyproject.toml README.md ./
COPY kairos_agent/ ./kairos_agent/
RUN pip install --no-cache-dir -e .

# Copy built frontend assets
COPY --from=frontend-builder /app/web-ui/dist ./web-ui/dist

# Expose port
EXPOSE 8000

# Run daemon
ENTRYPOINT ["python", "-m", "kairos_agent.main"]
CMD ["--host", "0.0.0.0", "--port", "8000"]
