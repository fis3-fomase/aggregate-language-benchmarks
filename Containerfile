# syntax=docker/dockerfile:1
# Benchmark image: builds every runner in its own stage and ships the artefacts, the
# runtimes they need and the `aggbench` orchestrator in a single runtime image.
# Versions are annotated for Renovate; framework versions live in the runners' manifests.

# renovate: datasource=docker depName=ubuntu
ARG UBUNTU_VERSION=24.04
# renovate: datasource=docker depName=eclipse-temurin
ARG TEMURIN_VERSION=21
# renovate: datasource=docker depName=rust
ARG RUST_VERSION=1.99
# renovate: datasource=docker depName=node versioning=node
ARG NODE_VERSION=24
# renovate: datasource=docker depName=ghcr.io/astral-sh/uv
ARG UV_VERSION=0.12.10
# renovate: datasource=github-releases depName=sbt/sbt extractVersion=^v(?<version>.*)$
ARG SBT_VERSION=1.13.1
# renovate: datasource=github-releases depName=bytecodealliance/wasmtime extractVersion=^v(?<version>.*)$
ARG WASMTIME_VERSION=50.0.1
# renovate: datasource=github-tags depName=micropython/micropython
ARG MICROPYTHON_VERSION=v1.29.0
# renovate: datasource=python-version depName=python
ARG PYTHON_VERSION=3.14.7

FROM ghcr.io/astral-sh/uv:${UV_VERSION} AS uv
FROM docker.io/library/node:${NODE_VERSION}-bookworm-slim AS node

# --- Dashboard: single self-contained HTML page -----------------------------------------
FROM node AS dashboard
WORKDIR /src/dashboard
COPY dashboard/package.json dashboard/package-lock.json ./
RUN npm ci
COPY dashboard ./
RUN npm run build

# --- YAAIR: native and WASI builds ----------------------------------------------------
FROM docker.io/library/rust:${RUST_VERSION} AS yaair
RUN rustup target add wasm32-wasip1
COPY runners/yaair /src/runners/yaair
RUN /src/runners/yaair/build.sh /out/yaair

# --- FCPP: GCC and Clang builds, plain and allocation-counting -------------------------
FROM docker.io/library/ubuntu:${UBUNTU_VERSION} AS fcpp
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates clang cmake g++ git ninja-build \
    && rm -rf /var/lib/apt/lists/*
COPY runners/fcpp /src/runners/fcpp
RUN CMAKE_GENERATOR=Ninja /src/runners/fcpp/build.sh /out/fcpp

# --- Phyelds: CPython and free-threaded environments, MicroPython bundle ---------------
FROM docker.io/library/ubuntu:${UBUNTU_VERSION} AS phyelds
ARG MICROPYTHON_VERSION
ARG PYTHON_VERSION
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        build-essential ca-certificates git libffi-dev pkg-config python3 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_PYTHON_INSTALL_DIR=/opt/uv-python UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=automatic
RUN uv python install "${PYTHON_VERSION}" "${PYTHON_VERSION}t"
COPY runners/phyelds /src/runners/phyelds
RUN UV_PROJECT_ENVIRONMENT=/opt/phyelds-cpython uv sync --project /src/runners/phyelds \
        --locked --no-dev --no-editable --python "${PYTHON_VERSION}" \
    && UV_PROJECT_ENVIRONMENT=/opt/phyelds-cpython-ft uv sync --project /src/runners/phyelds \
        --locked --no-dev --no-editable --python "${PYTHON_VERSION}t" \
    && /src/runners/phyelds/build.sh /out/phyelds
RUN git clone --depth 1 --branch "${MICROPYTHON_VERSION}" \
        https://github.com/micropython/micropython.git /tmp/micropython \
    && make -C /tmp/micropython/mpy-cross -j"$(nproc)" \
    && make -C /tmp/micropython/ports/unix submodules \
    && make -C /tmp/micropython/ports/unix -j"$(nproc)" \
    && install -D /tmp/micropython/ports/unix/build-standard/micropython /out/bin/micropython

# --- JVM languages: Kotlin (Collektive), Scala (ScaFi 2, ScaFi 3), Protelis ------------
FROM docker.io/library/eclipse-temurin:${TEMURIN_VERSION}-jdk-noble AS jvm
ARG SBT_VERSION
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential clang curl lld \
    && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /opt/sbt \
    && curl -fsSL "https://github.com/sbt/sbt/releases/download/v${SBT_VERSION}/sbt-${SBT_VERSION}.tgz" \
        | tar -xz --strip-components=1 -C /opt/sbt
ENV PATH=/opt/sbt/bin:$PATH
COPY runners/collektive /src/runners/collektive
RUN /src/runners/collektive/build.sh /out/collektive
COPY runners/scafi2 /src/runners/scafi2
RUN /src/runners/scafi2/build.sh /out/scafi2
COPY runners/scafi3 /src/runners/scafi3
RUN /src/runners/scafi3/build.sh /out/scafi3
COPY runners/protelis /src/runners/protelis
RUN /src/runners/protelis/build.sh /out/protelis

# --- Runtime image ----------------------------------------------------------------------
FROM docker.io/library/eclipse-temurin:${TEMURIN_VERSION}-jre-noble AS runtime
ARG WASMTIME_VERSION
ARG PYTHON_VERSION
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl git xz-utils \
    && rm -rf /var/lib/apt/lists/*
RUN arch="$(uname -m)" \
    && curl -fsSL "https://github.com/bytecodealliance/wasmtime/releases/download/v${WASMTIME_VERSION}/wasmtime-v${WASMTIME_VERSION}-${arch}-linux.tar.xz" \
        | tar -xJ --strip-components=1 -C /usr/local/bin "wasmtime-v${WASMTIME_VERSION}-${arch}-linux/wasmtime"
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=uv /uv /usr/local/bin/uv

COPY --from=phyelds /opt/uv-python /opt/uv-python
COPY --from=phyelds /opt/phyelds-cpython /opt/phyelds-cpython
COPY --from=phyelds /opt/phyelds-cpython-ft /opt/phyelds-cpython-ft
COPY --from=phyelds /out/bin/micropython /usr/local/bin/micropython
COPY --from=phyelds /out/phyelds /opt/aggbench/build/phyelds
COPY --from=yaair /out/yaair /opt/aggbench/build/yaair
COPY --from=fcpp /out/fcpp /opt/aggbench/build/fcpp
COPY --from=jvm /out/collektive /opt/aggbench/build/collektive
COPY --from=jvm /out/scafi2 /opt/aggbench/build/scafi2
COPY --from=jvm /out/scafi3 /opt/aggbench/build/scafi3
COPY --from=jvm /out/protelis /opt/aggbench/build/protelis

WORKDIR /workspace
COPY orchestrator /workspace/orchestrator
ENV UV_PYTHON_INSTALL_DIR=/opt/uv-python UV_LINK_MODE=copy
RUN UV_PROJECT_ENVIRONMENT=/opt/aggbench-venv uv sync --project /workspace/orchestrator \
        --locked --no-dev --no-editable --python "${PYTHON_VERSION}"
COPY targets.toml /workspace/
COPY suites /workspace/suites
COPY spec /workspace/spec
COPY runners /workspace/runners
COPY --from=dashboard /src/dashboard/dist/index.html /workspace/dashboard/dist/index.html

ARG GIT_COMMIT=unknown
ENV PATH=/opt/aggbench-venv/bin:$PATH \
    AGGBENCH_COMMIT=${GIT_COMMIT} \
    AGGBENCH_ROOT=/workspace \
    AGGBENCH_BUILD_DIR=/opt/aggbench/build \
    AGGBENCH_JAVA=/opt/java/openjdk/bin/java \
    AGGBENCH_NODE=/usr/local/bin/node \
    AGGBENCH_WASMTIME=/usr/local/bin/wasmtime \
    AGGBENCH_MICROPYTHON=/usr/local/bin/micropython \
    AGGBENCH_PYTHON_CPYTHON=/opt/phyelds-cpython/bin/python \
    AGGBENCH_PYTHON_FREETHREADED=/opt/phyelds-cpython-ft/bin/python
RUN mkdir -p /workspace/results && chmod 0777 /workspace/results

EXPOSE 8080
ENTRYPOINT ["aggbench"]
CMD ["targets"]
