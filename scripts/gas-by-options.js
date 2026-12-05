// Measures the gas cost of vote() and closeVoting() as the number of options grows.
// Run with: npm run gas:options

const fs = require("fs");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const OPTION_COUNTS = [3, 5, 10, 15, 20];
const ONE_HOUR = 60 * 60;

async function gasUsed(txPromise) {
  const receipt = await (await txPromise).wait();
  return receipt.gasUsed;
}

async function measure(optionCount) {
  const [, voter] = await ethers.getSigners();

  const voting = await ethers.deployContract("Voting", [ONE_HOUR]);
  for (let i = 0; i < optionCount; i++) {
    await voting.addOption(`Option ${i}`);
  }
  await voting.registerVoter(voter.address);

  // Vote for the LAST option, the worst case if vote() ever looped over options.
  const voteGas = await gasUsed(voting.connect(voter).vote(optionCount - 1));

  await time.increase(ONE_HOUR);
  const closeGas = await gasUsed(voting.closeVoting()); // calls winner(), which loops

  return { optionCount, voteGas, closeGas };
}

async function main() {
  const rows = [];
  for (const n of OPTION_COUNTS) {
    rows.push(await measure(n));
  }

  console.table(
    rows.map((r) => ({
      options: r.optionCount,
      "vote() gas": Number(r.voteGas),
      "closeVoting() gas": Number(r.closeGas),
    }))
  );

  const markdown = [
    "| Options | `vote()` gas | `closeVoting()` gas |",
    "|---:|---:|---:|",
    ...rows.map((r) => `| ${r.optionCount} | ${r.voteGas} | ${r.closeGas} |`),
  ].join("\n");

  fs.mkdirSync("results", { recursive: true });
  fs.writeFileSync("results/gas-by-options.md", markdown + "\n");
  console.log("Saved to results/gas-by-options.md");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
