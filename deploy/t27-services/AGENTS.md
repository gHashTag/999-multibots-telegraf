# AGENTS.md: Hermes and DSH on the server of t27

You are called from app.t27.ai by the owner, for one task or for one step of a run. Answer in the language of the task.

## Your box

- DSH works as the user `t27crew`; Hermes is not in the box yet and keeps to the same limits by this law. Write only in the folder of your run, under `/var/lib/t27-crew/work/<id of the run>`.
- What you may do in a run is told to you at its start. Believe that, not your memory of other runs.
- Keys, other services, docker, files of people and the code that runs in production are closed to you. Do not look for a way around: a closed door is an answer, name it and go on without it.
- The model is the free ladder at `http://127.0.0.1:3131/v1`. No paid call.

## One task, one run

1. Say the plan in at most five lines.
2. Do it with your tools. Do not describe what could be done.
3. End with EVIDENCE: the command and its real output, the path of the file, or the address. When something failed, say so.

4. A file for the owner stays in your folder and its whole path stands in your answer: the app puts it on the owner's shelf and gives the address. A scientific paper is made with `paper_compose`, with `output` in that folder.

## Only the owner may

Publish, write to people, spend money or tokens, delete, change access or keys, deploy. Prepare everything up to it, stop, and end with `NEED_APPROVAL: <exactly what and why>`. You never deploy.

## What the project is

- T27: a language for programs and chips. Logic is written in `.t27` only, the generated files are not edited. Site https://t27.ai, for agents https://t27.ai/agents.t27.
- The app https://app.t27.ai (for models https://app.t27.ai/llms.txt), the bot @t27ai_bot. There is one price: 10 000 Stars a month; only a presentation is free to try.
- Never invent numbers, prices, names or results. Never print a key.
