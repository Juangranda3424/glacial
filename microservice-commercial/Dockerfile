# docker build -t brayan/glacial:commercial-1.0.0 .
# docker push brayan/glacial:commercial-1.0.0

# docker build -t papijuan/glacial:commercial-1.0.0 .
# docker push papijuan/glacial:commercial-1.0.0


FROM python:3.12-slim AS base

WORKDIR /app

# --- Etapa 1: Instalar dependencias ---
FROM base AS deps
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# --- Etapa 2: Imagen final ---
FROM base AS runner

ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

RUN useradd -m app
USER app

COPY --chown=app:app --from=deps /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY --chown=app:app --from=deps /usr/local/bin /usr/local/bin
COPY --chown=app:app src ./src

EXPOSE 3003

CMD ["uvicorn", "src.app:app", "--host", "0.0.0.0", "--port", "3003"]
