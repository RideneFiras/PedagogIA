# Pedagog'IA — top-level Makefile
# Run `make help` for the list of targets.

FRONTEND_DIR := frontend
BACKEND_DIR  := backend
VENV         := $(BACKEND_DIR)/.venv
UVICORN      := $(VENV)/bin/uvicorn
PIP          := $(VENV)/bin/pip

# Pick the best available Python ≥ 3.10. Override with `make PYTHON=python3.13 ...`
PYTHON ?= $(shell command -v python3.13 || command -v python3.12 || command -v python3.11 || command -v python3.10 || command -v python3)

# Use bash so trap/wait work
SHELL := /bin/bash

.PHONY: help install install-frontend install-backend dev frontend backend stop clean

help: ## Show this help
	@echo ""
	@echo "Pedagog'IA — commands"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'
	@echo ""

# ---------------------------------------------------------------------------
# Install
# ---------------------------------------------------------------------------

install: install-frontend install-backend ## Install all dependencies (front + back)

install-frontend: ## npm install in frontend/
	cd $(FRONTEND_DIR) && npm install

install-backend: $(VENV) ## pip install -e . in backend/ (creates .venv if missing)
	$(PIP) install -e $(BACKEND_DIR)

$(VENV):
	@if [ -z "$(PYTHON)" ]; then echo "No usable python found. Install Python 3.10+."; exit 1; fi
	@echo "Using $(PYTHON) ($$($(PYTHON) --version))"
	$(PYTHON) -m venv $(VENV)
	$(PIP) install --upgrade pip

# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------

dev: ## Run frontend (:3010) and backend (:8000) together — Ctrl+C stops both
	@echo "Starting backend on :8000 and frontend on :3010 — Ctrl+C to stop"
	@trap 'kill 0' INT TERM EXIT; \
	$(MAKE) backend & \
	$(MAKE) frontend & \
	wait

frontend: ## Run only the Next.js dev server (:3010)
	cd $(FRONTEND_DIR) && npm run dev

backend: ## Run only the FastAPI dev server (:8000)
	@if [ ! -x "$(UVICORN)" ]; then echo "venv missing — run 'make install-backend' first"; exit 1; fi
	@if [ ! -f "$(BACKEND_DIR)/.env" ]; then echo "backend/.env missing — copy from .env.example and fill in"; exit 1; fi
	cd $(BACKEND_DIR) && ../$(UVICORN) app.main:app --reload --port 8000

# ---------------------------------------------------------------------------
# Housekeeping
# ---------------------------------------------------------------------------

stop: ## Force-kill anything left on ports 3010 / 8000
	-@pkill -f "next dev -p 3010" 2>/dev/null || true
	-@pkill -f "uvicorn app.main:app" 2>/dev/null || true
	-@sleep 1
	@echo "Ports cleared."

clean: ## Remove build artefacts (.next, __pycache__, .venv stays)
	-rm -rf $(FRONTEND_DIR)/.next
	-find $(BACKEND_DIR) -type d -name __pycache__ -prune -exec rm -rf {} +
	-find $(BACKEND_DIR) -type d -name .mypy_cache -prune -exec rm -rf {} +
	-find $(BACKEND_DIR) -type d -name .ruff_cache -prune -exec rm -rf {} +
	@echo "Cleaned."
