FROM node:24.22.0-bookworm-slim@sha256:91acba91b842bec0bf7ea6f5e09c644c7ccad72c4996ed9616d861d1c7cd60d4
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
COPY --chown=1000:1000 store /store
COPY serve-store.mjs /server/serve-store.mjs
USER 1000:1000
RUN git -C /store init -q -b main && git -C /store add . && \
    git -C /store -c user.name="RoninUI local build" -c user.email="build@localhost" commit -qm "Local RoninUI package"
ENV HOST=0.0.0.0 PORT=18080
CMD ["node", "/server/serve-store.mjs"]
