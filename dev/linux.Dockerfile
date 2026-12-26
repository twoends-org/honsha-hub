# The Linux that the tests run in from a machine that is not Linux: `dev/tests.ts` builds it at each run,
# from docker's cache after the first. It holds Node.js, as the pipeline has it, and git: the tests need nothing else.
FROM node:26-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e

RUN apt-get update \
 && apt-get install --yes --no-install-recommends git \
 && rm -rf /var/lib/apt/lists/*

# The repository of the machine is mounted here, and belongs to another user than the one that reads it.
RUN git config --system --add safe.directory /repository

USER node
WORKDIR /home/node
