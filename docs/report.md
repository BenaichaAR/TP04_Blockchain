# TP4 — Multi-option Voting Smart Contract in Solidity

**Course:** Blockchain & MPC — Master 2 · **Team:** BEN AICHA Abderrahmane, HALA Mohammed Islam · **Date:** December 2026

## 1. Objective

A department election with three to five options. A chairperson registers voters; each registered voter votes
once before a deadline; anyone can read the results. The contract was written and tested by hand in **Remix**
(Remix VM), then moved to **Hardhat** for automated tests, gas measurements and a deployment on a local node.

| Tool | Version / use |
|---|---|
| Solidity | `^0.8.20` (compiled with 0.8.24 in Hardhat) — arithmetic overflow is checked by the compiler |
| Remix IDE | 2.6.19, Remix VM (Osaka): manual tests from five accounts |
| Hardhat | 2.30 + `hardhat-toolbox` (ethers v6, Mocha/Chai, `hardhat-gas-reporter`), Node.js 24 |

## 2. Design

### 2.1 State

| Variable | Type | Role |
|---|---|---|
| `chairperson` | `address` | Deployer of the contract; the only one allowed to set up the election |
| `deadline` | `uint256` | Unix time after which writing is refused (`block.timestamp + duration` at deploy) |
| `closed` | `bool` | Set once by `closeVoting`, prevents announcing the result twice |
| `options` | `Option[]` | `struct Option { string name; uint256 voteCount; }` — the option id is its index |
| `isRegistered` | `mapping(address => bool)` | Voter list |
| `hasVoted` | `mapping(address => bool)` | One vote per address |

Voters are stored in **mappings** rather than arrays: "is this address registered / has it voted?" is answered in
constant time, with no loop and no gas cost that grows with the number of voters.

### 2.2 Functions, access control and events

| Function | Who | Checks, in order | Effect / event |
|---|---|---|---|
| `constructor(duration)` | deployer | — | `chairperson = msg.sender`, `deadline = now + duration` |
| `addOption(name)` | chairperson | `onlyChairperson`, `beforeDeadline` | push `{name, 0}` |
| `registerVoter(addr)` | chairperson | `onlyChairperson`, `beforeDeadline`, `AlreadyRegistered` | `VoterRegistered(addr)` |
| `vote(optionId)` | voter | `beforeDeadline`, `NotRegistered`, `AlreadyVoted`, `InvalidOption` | count + 1, `Voted(voter, id)` |
| `closeVoting()` | chairperson | `onlyChairperson`, `DeadlineNotReached`, `AlreadyClosed` | `VotingClosed(name, votes)` |
| `getResults()`, `winner()`, `optionCount()` | anyone | — (`view`, free) | — |

**Modifiers.** `onlyChairperson` reverts with `NotChairperson` when `msg.sender` is not the chairperson;
`beforeDeadline` reverts with `DeadlinePassed` once `block.timestamp >= deadline`.

**Errors.** Eight custom errors (`NotChairperson`, `NotRegistered`, `AlreadyRegistered`, `AlreadyVoted`,
`InvalidOption`, `DeadlinePassed`, `DeadlineNotReached`, `AlreadyClosed`) replace `require` strings: the revert data
is a 4-byte selector instead of a full string, which is cheaper, and the error name is explicit in Remix and in tests.

**Design choices.**

- `vote()` follows *checks → effects → event*: every condition is verified before any state is written, so a
  rejected vote changes nothing.
- A contract never runs by itself. Votes are refused automatically after the deadline, but announcing the
  result needs a transaction: this is why `closeVoting()` exists and emits `VotingClosed`.
- `winner()` keeps the first option with the highest count (strict `>`), so a tie goes to the option added first.
  It returns `("", 0)` when nobody has voted. It is `public` because `closeVoting()` calls it internally.

## 3. Experiments

### 3.1 Manual test in Remix

The contract was deployed from Account 1 (chairperson) with a 900-second duration at
`0x9D7f74d0C41E726EC95884E0e97Fa6129e3b5E99`. The chairperson added *Ahmed*, *Sara*, *Yacine* and registered
Accounts 2, 3 and 4, which voted 1, 1 and 0. `getResults()` returned `Ahmed,1,Sara,2,Yacine,0` and `winner()`
returned `Sara, 2` (Figure 1). Every registration produced a `VoterRegistered` log whose second topic is the
voter address, because the parameter is `indexed`.

![Votes and results in Remix](img/remix-votes-results.webp){: .fig-wide }

*Figure 1 — Three votes from three accounts (green), then `getResults()` decoded as `Ahmed,1,Sara,2,Yacine,0`.*
{: .caption }

**Reading a transaction.** `registerVoter` cost **49,918 gas** = 21,000 (base cost of any transaction)
+ 432 (36 bytes of call data) + 28,486 (execution). Calls such as `getResults()` are free from outside: they are
not mined. The `data` field of each vote ends with the chosen option (`0x012…00001` = `vote(1)`): **votes are
public**, which matters for the security analysis.

**Illegal actions.** Each attempt was rejected with the expected error and `logs: 0` — the state was reverted.

| # | Attempt | Account | Observed error |
|---|---|---|---|
| 1 | Vote twice | Account 2 | `AlreadyVoted` (Figure 2) |
| 2 | Vote without being registered | Account 5 | `NotRegistered` |
| 3 | Add an option without being chairperson | Account 2 | `NotChairperson` |
| 4 | Register the same voter twice | Account 1 | `AlreadyRegistered` |
| 5 | `vote(5)` from an unregistered account | Accounts 1, 5 | `NotRegistered` — registration is checked before the option id |

The other failure cases (`InvalidOption`, `DeadlineNotReached`, `DeadlinePassed`, `AlreadyClosed`) and the
`VotingClosed` event are covered by the automated tests below.

![AlreadyVoted in Remix](img/remix-err-alreadyvoted.webp){: .fig-narrow }

*Figure 2 — Account 2 votes a second time: the transaction is reverted with `AlreadyVoted`.*
{: .caption }

### 3.2 Automated tests (Hardhat, Mocha + Chai)

Fourteen tests share one fixture (3 options, 2 registered voters) restored with `loadFixture`, so every test starts
from the same state. Time is moved past the deadline with `time.increaseTo`. Result: **14 passing**.

| Group | Tests |
|---|---|
| Setup (5) | chairperson and deadline set; chairperson adds options; `NotChairperson`; `VoterRegistered` emitted; `AlreadyRegistered` |
| Voting (5) | valid vote counted + `Voted` emitted; `AlreadyVoted`; `NotRegistered`; `InvalidOption`; `DeadlinePassed` |
| Results (4) | `getResults` names and counts; `winner`; `DeadlineNotReached`; `VotingClosed("Sara", 1)` then `AlreadyClosed` |

### 3.3 Gas costs

Measured with `hardhat-gas-reporter` (`npm run test:gas`) and with `scripts/gas-by-options.js`, which deploys a
fresh contract for each size, votes for the **last** option and closes the vote.

| Operation | Gas |
|---|---:|
| Deployment | 1,272,660 |
| `addOption` | 56,706 – 73,818 |
| `registerVoter` | 49,917 – 49,929 |
| `vote` | 57,557 – 74,657 |
| `closeVoting` (3 options) | 63,176 |

| Options | `vote()` | `closeVoting()` |
|---:|---:|---:|
| 3 | 74,657 | 63,176 |
| 5 | 74,657 | 68,150 |
| 10 | 74,657 | 80,585 |
| 15 | 74,657 | 93,020 |
| 20 | 74,657 | 105,455 |

**`vote()` does not depend on the number of options**: it reaches the option directly by index. Its two values
come from storage pricing: the first vote for an option turns `voteCount` from 0 to 1 (a new storage slot),
the next one from 1 to 2, which is 17,100 gas cheaper. **`closeVoting()` grows linearly**, by about 2,487 gas per
option, because `winner()` loops over all options.

### 3.4 Deployment on the local Hardhat network

`npm run node` starts a local chain and `npm run deploy:local` deploys the contract and adds the three options;
the details are saved in `results/deployment-localhost.json`.

| Field | Value |
|---|---|
| Network | Hardhat local node, chain id 31337 |
| Contract | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| Deployment tx | `0xdd5285227d9ad07b40d361f6bdbb9333cbabe4fa26f3f3e91f9fb96ee4dd43e7` |
| Block / gas | 1 / 1,272,660 |

On a fresh node the contract always gets this address, because it depends only on the deployer and its nonce.
`npm run demo:local` then registers three voters, casts three votes, shows that a double vote (`AlreadyVoted`)
and a stranger's vote (`NotRegistered`) are refused, and prints `Winner: Sara (2 votes)`. Deployment to Sepolia
(optional) was not performed.

## 4. Security analysis

**1. Chairperson abuse.** The chairperson alone decides who votes and which options exist, so they could register
addresses they control or add an option while the vote is running. *Handled:* the chairperson cannot change a
vote, edit a count, remove a voter or move the deadline (no such function exists), and every registration is a public
`VoterRegistered` event that anyone can audit. *Not handled:* fake voters. *Fix:* freeze the voter list and options
in a separate setup phase, and replace the single chairperson by several admins (`AccessControl`) or a multisig.

**2. Public votes and front-running.** Every transaction is public, even while it waits in the mempool: the live
tally can be read at any time, so late voters can vote strategically, a voter can prove their choice (vote buying),
and a vote sent seconds before the deadline may be mined after it (`block.timestamp` is set by the block proposer,
precise to about one block). *Handled:* one vote per address that cannot be changed. *Not handled:* secrecy —
transparency is the requirement here. *Fix:* commit–reveal, or homomorphic encryption of the votes (TP5).

**3. Denial of service from loops.** `closeVoting()` calls `winner()`, which loops over the options. With the
60,000,000 block gas limit of the Hardhat network, about **24,000 options** would make `closeVoting()` impossible
to execute. *Handled:* `vote()` has no loop and a constant cost, so voters can never be blocked; only the chairperson
can add options, and adding thousands would cost them far more than any real election needs. *Not handled:* there is
no maximum. *Fix:* a `MAX_OPTIONS` constant checked in `addOption`, or tracking the leader inside `vote()`.

**Other points.** Integer overflow is impossible (checked arithmetic since 0.8). Reentrancy is impossible: the
contract never sends ether nor calls another contract. Ties favour the option added first, which the chairperson
chooses.

| Risk | Impact | Handled? | Fix |
|---|---|---|---|
| Chairperson abuse | High | Partly — counts and votes cannot be edited, registrations are public | Setup phase, multisig / `AccessControl` |
| Public votes, front-running | Medium | No — transparent by design | Commit–reveal, homomorphic encryption (TP5) |
| DoS from loops | Low (~24,000 options) | Partly — `vote()` is constant-cost | `MAX_OPTIONS`, track the leader in `vote()` |

## 5. Conclusion

The contract meets every requirement of the brief: options, registered voters, one vote before the deadline, public
results, two modifiers, three events and explicit custom errors. It was checked by hand in Remix, by 14 automated
tests and on a local Hardhat node. The gas study shows the key property of the design: voting has a constant cost,
only the final count loops. Its main limits are trust in the chairperson and the lack of vote secrecy, the
latter being the subject of TP5. The delegation bonus was not implemented. Commands to reproduce every result
are listed in `README.md`.
