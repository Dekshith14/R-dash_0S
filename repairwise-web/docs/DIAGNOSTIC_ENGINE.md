# RepairWise — Diagnostic Engine Specification

## Core Principle
Structured, deterministic diagnostic rules are the source of truth. Any future LLM provider operates strictly as an explanation and question-phrasing layer grounded in database records.

## Fault Classification States
- `POSSIBLE_FAULT`: Symptom overlaps with this component; further evidence needed.
- `SUSPECTED_FAULT`: Multiple corroborating answers or measurements point here; still requires verification.
- `CONFIRMED_FAULT`: Only assigned after verified hardware evidence or professional inspection.

## Confidence Levels
- `LOW`
- `MODERATE`
- `HIGH`
- `PROFESSIONALLY_VERIFIED`

## Safety Gates
If a user reports a swollen battery, physical puncture, burning smell, liquid ingress while charging, or dangerous overheating:
- Immediately halt DIY instructions.
- Display a critical safety warning.
- Recommend professional service and safe device power-down/isolation.
