# My Digital Crib OS

An operating system for a talent manager who looks after content creators: who to recruit, which brands to write to, where every deal stands, what was paid and what needs doing today. It runs entirely on one computer.

> **This is a demonstration.** The agency (“My Digital Crib”), its manager, and every creator, brand, contact, deal, figure, email and guide in it are fictional. Social handles end in `.demo` and web addresses use `.example`, a domain nobody can register. Any resemblance to real people or companies is a coincidence.

## Try it

**Live demo:** https://mydigitalcrib.github.io/influencer-OS/

Everything you change there stays in your own browser. Nobody else sees it.

### On your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
cd app
npm ci
npm run dev
```

Open http://localhost:5210. The first visit fills the workspace with made-up records, dated around today so it always looks in use. Change anything you like.

The first visit offers a **tutorial that plays like a small game**: six short levels, each about a minute. A guide shows what every page is for and asks you to try one thing on it. You can leave at any time and go back to it with the **Tutorial** button at the top.

**To start over:** in the live demo, clear this site’s data in your browser and reload. On your computer, stop the app, delete the `workspace-data` folder next to `app`, clear this site’s data in your browser, and open it again.

## What it does

| Area | What’s there |
| --- | --- |
| **Workspace** | An overview with what needs attention, My Day (what’s late, for today and coming), a calendar with drag and drop, tasks, and everything that depends on someone else |
| **Talent** | The roster, creator discovery with search criteria and scoring, and a recruitment board from “discovered” to “signed”. Each creator has a profile with social numbers over time, rates, brand limits, contact log, files and history |
| **Business** | Brands and contacts, brand outreach with follow-ups, and a deal pipeline with every offer, approval and contract check. A signed deal becomes a campaign with its content and dates |
| **Finance** | What’s proposed, signed, invoiced, paid and earned, with commission rules and amounts kept apart by currency |
| **Intelligence** | Weekly trend reports by stage, a research library, performance figures and a pricing calculator |
| **Resources** | Email templates in English and Spanish, a prompt library with versions and details that fill themselves in, step-by-step workflows, a knowledge base, and documents and links |
| **System** | Safe imports with a preview and undo, automations, backup and restore, password and encryption, and themes |

The menu is a **library card cabinet** along the bottom: open a drawer and take the card of the page you want. A red tag says something is waiting, a ribbon marks the drawer you’re in, and the star on a card keeps it in a Favorites drawer.

`Ctrl+K` searches everything. **Personalize** changes the look: this demonstration opens in *Cozy library*, a pixel-art desk where the cat, the lamp and the tea can be touched.

## What’s simulated

The workspace never sends, signs or approves anything by itself. In this demonstration it can’t reach the outside either:

| In real use | Here |
| --- | --- |
| Links to Gmail, Google Calendar, social profiles, AI tools and documents | They open a local page that says what would have opened |
| The company’s own system (“Crib HQ”) | Fictional. The app lists what a person would type there; it never connects to it |
| Emails in the Inbox | Made-up examples. Email drafts are only text to copy |
| Automations and their runs | Made-up history. The app never starts them |
| Imports from Apollo, ChatGPT, Claude or Codex | The importer is real and works with your own CSV, JSON, Markdown, TXT or YAML files. Nothing is connected |

A content security policy in the page blocks connections to other servers and stops forms from being sent. One exception: if you choose a background picture by its web address in Personalize, your browser loads that picture.

## How it’s built

- **React 19** and **Vite**, in plain JavaScript. No UI library, no database and no accounts. Fonts and icons are bundled, so it works offline.
- **Local first.** Changes are saved in the browser and, through a small Node server, to a file in `workspace-data/`, with a dated copy each day. Two open windows combine their changes.
- **Versioned data.** Older saved data is brought up to date step by step, and a copy is kept first.
- **Optional encryption** with a password (AES-256, using the browser’s own Web Crypto).
- **Rules apart from screens.** Files such as `crm/model.js` and `finance/model.js` hold the logic as plain functions, which is what the tests check.

```
app/
  src/
    App.jsx, nav.js                pages and connections between them
    cabinet/                       the menu: a library card cabinet, and its cat
    overview/ daily/ search/       overview, notices, My Day, tasks, search
    talent/ corporate/             roster, profiles, discovery, recruitment, checks
    crm/ finance/                  brands, outreach, deals, campaigns, money
    reports/ prompts/ workflows/   trend reports, prompt library, workflows
    templates/ knowledge/          emails, handbook, documents
    imports/ automations/          imports with undo, automations
    pixel/ alive/ appearance.js    themes, pictures and movement
    schema.js, storage.js, merge.js, fileSync.js, lock.js   saving, versions, encryption
    tutorial/                      the levels, the guide and the cat
    demo/                          the fictional data and the simulated links
  server/                          saves to a file on this computer only
  tests/                           automated checks
```

## Checks

```bash
npm test        # 27 files of automated checks
npm run build   # production build in app/dist
```

## Rights

Shared as a portfolio piece. No licence to reuse the code is granted. Product names mentioned in the interface belong to their owners, who aren’t connected with this project. Libraries keep their own licences.
