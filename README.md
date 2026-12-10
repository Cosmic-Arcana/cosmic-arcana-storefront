# Cosmic Arcana — Storefront

The face of Cosmic Arcana: the web application users interact with, and the Backend-for-Frontend (BFF) that stands between them and the rest of the system.

Further product gaps (including GDPR pages): `docs/completeness-audit.md` in the workspace.

## The idea

Cosmic Arcana is an AI-native fortune-telling experience.

A user asks a question — about a decision, a relationship, a career move, or simply what the coming week might bring — and an AI agent answers the way a digital fortune-teller would. It draws tarot cards, looks at what is happening in the sky, remembers previous readings, and weaves everything into a personal, entertaining prediction.

The predictions are **fictional and reflective** by design. They are an invitation to think, not a claim about the future. Real-world data such as NASA imagery or astronomical events is used as storytelling material — symbolism, themes, atmosphere — and is never presented as evidence that the future can be predicted. The product always keeps a visible line between what was *retrieved from the real world* and what was *imagined*.

The core loop:

```text
User question
    ↓
Prediction / tarot request
    ↓
AI agent
    ↓
Relevant tools and context
    ↓
Optional cosmic, historical or personal context
    ↓
AI interpretation
    ↓
Fictional prediction
    ↓
Saved reading
```

## How it is being built

Cosmic Arcana is also an experiment: how far can one software engineer push Claude Code as an engineering partner?

The project is **vibe-coded**. It is built through **Claude Code Remote Control** (a session on a development machine, driven from a smartphone) **and through Cursor**. After the hackathon, about **$190 of Cursor usage credits** remain. There is no fixed schedule and no desk required. Work happens wherever the engineer happens to be — in small pockets of free time (a commute, a queue, a quiet evening) and whenever there are tokens left that are worth spending. The roadmap is shaped as much by spontaneous ideas as by a plan. A feature often starts as a thought typed on a phone and ends as a reviewed commit.

That way of working shapes the engineering:

- **Claude implements, the engineer steers.** Most of the code is delegated; architecture, service boundaries and review stay in human hands.
- **Context lives in the repositories.** Any session must be able to pick up where the previous one stopped, so knowledge is kept in `CLAUDE.md` files, progress notes, conventions, skills and hooks — not in anyone's memory.
- **Small slices.** Tasks are cut small enough to plan, implement, review and commit from a phone screen.
- **Automated quality gates.** Tests, structured logging and consistent conventions catch what a small screen might miss.
- **Multi-repository by design.** Every service lives in its own repository, which makes cross-repository context sharing part of the experiment.
- **Deliberate context budgeting.** Short sessions reward tight prompts, focused tools and small outputs — the same discipline the product asks of its own AI agent.

## The system

Cosmic Arcana is split into independent services, each in its own repository:

| Service | Role |
| --- | --- |
| **cosmic-arcana-storefront** *(this repository)* | Web application and BFF — everything the user sees, and the only API the browser talks to |
| **ai-service-api** | The fortune-teller's mind — predictions, tarot readings and all AI-specific business logic |
| **nasa-service-api** | The window to the real sky — retrieves, normalizes and caches NASA and astronomical data |
| **mcp-service-api** | The AI agent's doorway — exposes application capabilities as MCP tools, with agent authentication and on-behalf-of access |

Around them sit a few parts that do not have their own repositories yet: a **CQRS command layer** that orchestrates use cases, a **Redis / BullMQ broker** that carries domain events, a **PostgreSQL read model** that stores readings, and a **PostgreSQL MCP server** that gives the agent restricted, user-scoped database access.

```text
User
  │
  ▼
Storefront (Next.js + BFF) ◄─────────────── queries ───────────────┐
  │                                                                │
  │ commands                                                       │
  ▼                                                                │
Command layer (NestJS CQRS)                                        │
  │                                                                │
  ├──► AI service ─────┐                                           │
  └──► NASA service ───┤                                           │
                       │ domain events                             │
                       ▼                                           │
             Broker (Redis / BullMQ) ──► Read model (PostgreSQL) ──┘


AI agent (Claude) ── MCP ──► MCP service ──┬──► Command layer
                                           └──► PostgreSQL MCP ──► cosmic_agent schema (RLS)
```

## What this service does

### The web application

Everything the user experiences:

- asking a question and choosing the kind of reading;
- watching the reading unfold — the cards drawn, the cosmic context gathered, the prediction revealed;
- revisiting past readings and seeing how earlier predictions connect to new ones;
- signing in and managing their own account.

The storefront is responsible for making the line between fiction and fact obvious. A card's meaning and a NASA observation must never look like the same kind of information.

### The BFF

The Next.js API layer is the **only** API the frontend talks to. It exists exclusively for this frontend and is shaped around what the screens need, not around how the internal services are organized.

- **Authentication** — signs users in through Identity, keeps its access/refresh tokens in HttpOnly cookies, and forwards the access token to resource services.
- **Commands** — translates user actions ("ask a question", "draw cards") into commands for the command layer.
- **Queries** — reads finished readings and history from the read model, already shaped for the UI.
- **Correlation** — every user action starts its story here. The BFF assigns the correlation id that follows the request through every service, so a single reading can be traced end to end.
- **Shielding** — internal services, their protocols and their failures are never exposed directly to the browser.

### What it does not do

The storefront does not generate predictions, call NASA, talk to the AI model or expose tools to the agent. Those responsibilities belong to the other services; the storefront asks for them and presents the results.

## On the horizon

Ideas that may shape the project next. In the spirit of spontaneous development, they are directions rather than commitments:

- **Smartwatch integration** — quick questions and short readings from the wrist.
- **Driver injection** — pluggable drivers injected into the system, some bringing AI features of their own, such as an MCP server.
