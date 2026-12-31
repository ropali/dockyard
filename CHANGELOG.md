# Changelog

All notable changes to this project will be documented in this file.

## [0.8.1] - 2026-12-31

### 🐛 Bug Fixes

- *(build)* Limit bollard ssh feature to unix targets for Windows builds

## [0.8.0] - 2026-12-31

### 🚀 Features

- Integrated terminal support (#44)
- *(docker)* Support custom Docker daemon hosts including SSH and TLS

### 📚 Documentation

- Update README for current features and release workflow

### ⚙️ Miscellaneous Tasks

- *(release)* Add release automation script

## [0.7.0] - 2026-12-31

### 🚀 Features

- *(ui)* Revamp interface with new layout
- *(ui)* Add multi-select delete for containers and volumes and Docker image tagging
- *(terminal)* Detect installed terminals dynamically and show opening progress
- Docker Compose UI separation (#43)

### 🐛 Bug Fixes

- Negotiate Docker API version at startup for older daemon compatibility
- Start app without Docker daemon and show connection error screen (#8)

### ⚙️ Miscellaneous Tasks

- Upgrade to daisyUI v5, Tailwind CSS v4, and migrate icons to lucide-react

### Build

- *(release)* Reduce binary size with optimized profile and native TLS

## [0.5.0] - 2025-03-06

### 🚀 Features

- Windows support (#41)
