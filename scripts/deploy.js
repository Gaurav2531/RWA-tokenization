const { ethers } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deployer :", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Balance  :", ethers.formatEther(balance), "BNB");

  // 1. Deploy MockPriceFeed
  console.log("\n1. Deploying MockPriceFeed...");
  const MockFeed = await ethers.getContractFactory("MockPriceFeed");
  const feed = await MockFeed.deploy(195000000000n, "Gold / USD");
  await feed.waitForDeployment();
  console.log("   MockPriceFeed:", feed.target);

  // 2. Deploy RWAToken
  console.log("2. Deploying RWAToken...");
  const RWAToken = await ethers.getContractFactory("RWAToken");
  const rwa = await RWAToken.deploy(
    "Gold",
    "ipfs://QmReplaceWithPinataHashLater",
    feed.target,
    ethers.parseEther("1000000")
  );
  await rwa.waitForDeployment();
  console.log("   RWAToken:", rwa.target);

  // 3. Save addresses
  const addresses = {
    network: "BSC Testnet",
    chainId: 97,
    deployer: deployer.address,
    MockPriceFeed: feed.target,
    RWAToken: rwa.target,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync("deployed-addresses.json", JSON.stringify(addresses, null, 2));

  console.log("\nDeployment Complete!");
  console.log("MockPriceFeed :", feed.target);
  console.log("RWAToken      :", rwa.target);
  console.log("BSCScan:", `https://testnet.bscscan.com/address/${rwa.target}`);
}

main().catch((err) => { console.error(err); process.exit(1); });