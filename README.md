# TP4 — Multi-option voting smart contract

A department election in Solidity: the chairperson adds options and registers voters,
each registered voter votes once before a deadline, and anyone can read the results.

## Project layout

```
contracts/Voting.sol          the smart contract
test/Voting.js                14 automated tests (Mocha + Chai)
scripts/gas-by-options.js     gas cost of vote() for 3 → 20 options
scripts/deploy.js             deploys the contract and adds 3 options
scripts/demo.js               plays a small election on the deployed contract
results/                      generated gas reports
docs/report.pdf               the 4-page report (source: docs/report.md, figures in docs/img/)
docs/remix-guide.md           step-by-step manual test in Remix IDE
docs/security-review.md       three risks, how the design handles them, possible fixes
docs/part1-solidity-remix.html  study guide for part 1 (Arabic), with an interactive simulator
```

## Requirements

- Node.js 20+
- Hardhat 2 (installed by `npm install`)

## How to run

```bash
npm install            # install Hardhat and plugins
npm run compile        # compile the contract
npm test               # run the 14 tests
npm run test:gas       # run the tests + gas report (saved to results/gas-report.txt)
npm run gas:options    # gas of vote() for 3, 5, 10, 15, 20 options (saved to results/gas-by-options.md)
```

## Deploy on the local Hardhat network

Needs two terminals, both inside `TP4/`.

```bash
# Terminal 1: start a local blockchain (keep it open, Ctrl+C to stop)
npm run node

# Terminal 2: deploy, then play a small election on it
npm run deploy:local   # prints the contract address and tx hash (saved to results/deployment-localhost.json)
npm run demo:local     # registers 3 voters, votes, tries 2 cheats, prints the winner
```

Run `deploy:local` again before each `demo:local` (the demo registers the same voters, so a second run on
the same contract fails with `AlreadyRegistered`).
