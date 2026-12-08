# photo-to-ascii-3d: Blender LTS + the converter's Python packages. Fallback for machines where
# `run.py setup` cannot work, and the image used for development. Nothing is installed on the host.
FROM ubuntu:24.04
ARG BLENDER=5.2.5
ARG SHA256=6a93f1316ea794dec3027129fbc05f48b368184be25a8f993dd0301a6020a204
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils \
      libx11-6 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libxext6 \
      libgl1 libegl1 libgl1-mesa-dri libglib2.0-0 python3 python3-pip python3-venv \
 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL -o /tmp/b.tar.xz \
      https://download.blender.org/release/Blender5.2/blender-${BLENDER}-linux-x64.tar.xz \
 && echo "${SHA256}  /tmp/b.tar.xz" | sha256sum -c - \
 && mkdir /opt/blender && tar -xJf /tmp/b.tar.xz -C /opt/blender --strip-components=1 \
 && rm /tmp/b.tar.xz && ln -s /opt/blender/blender /usr/local/bin/blender
COPY skills/photo-to-ascii-3d/requirements-lock.txt /tmp/requirements-lock.txt
RUN pip3 install --break-system-packages --no-cache-dir -r /tmp/requirements-lock.txt
# The image's own Python already has the pinned packages: run.py uses it instead of looking for a venv.
ENV ASCII3D_VENV=/usr ASCII3D_BLENDER=/usr/local/bin/blender HOME=/tmp PYTHONDONTWRITEBYTECODE=1
WORKDIR /work
