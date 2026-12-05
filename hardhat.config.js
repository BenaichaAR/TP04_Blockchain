require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.24",

  gasReporter: {
    enabled: process.env.REPORT_GAS === "true",
    outputFile: "results/gas-report.txt",
    forceTerminalOutput: true,
    noColors: true,
  },
};
