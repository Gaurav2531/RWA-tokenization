const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RWA Gold Token", () => {
  let rwa, feed, owner, user1, user2;

  beforeEach(async () => {
    [owner, user1, user2] = await ethers.getSigners();

    const Feed = await ethers.getContractFactory("MockPriceFeed");
    feed = await Feed.deploy(195000000000n, "Gold / USD");

    const RWA = await ethers.getContractFactory("RWAToken");
    rwa = await RWA.deploy(
      "Gold",
      "ipfs://test",
      await feed.getAddress(),
      ethers.parseEther("1000000")
    );
  });

  describe("Deployment", () => {
    it("deployer is auto-whitelisted", async () => {
      expect(await rwa.whitelist(owner.address)).to.equal(true);
    });
    it("correct name and symbol", async () => {
      expect(await rwa.name()).to.equal("RWA Gold Token");
      expect(await rwa.symbol()).to.equal("RWAG");
    });
    it("correct initial reserve", async () => {
      expect(await rwa.totalReserve()).to.equal(ethers.parseEther("1000000"));
    });
  });

  describe("Whitelist", () => {
    it("admin can whitelist user", async () => {
      await rwa.addToWhitelist(user1.address);
      expect(await rwa.whitelist(user1.address)).to.equal(true);
    });
    it("admin can remove from whitelist", async () => {
      await rwa.addToWhitelist(user1.address);
      await rwa.removeFromWhitelist(user1.address);
      expect(await rwa.whitelist(user1.address)).to.equal(false);
    });
    it("non-admin cannot whitelist", async () => {
      await expect(rwa.connect(user1).addToWhitelist(user2.address)).to.be.reverted;
    });
    it("batch whitelist works", async () => {
      await rwa.batchWhitelist([user1.address, user2.address]);
      expect(await rwa.whitelist(user1.address)).to.equal(true);
      expect(await rwa.whitelist(user2.address)).to.equal(true);
    });
  });

  describe("Minting", () => {
    it("admin can mint to whitelisted", async () => {
      await rwa.addToWhitelist(user1.address);
      await rwa.mint(user1.address, ethers.parseEther("100"));
      expect(await rwa.balanceOf(user1.address)).to.equal(ethers.parseEther("100"));
    });
    it("cannot mint to non-whitelisted", async () => {
      await expect(
        rwa.mint(user1.address, ethers.parseEther("100"))
      ).to.be.revertedWith("Address not KYC whitelisted");
    });
    it("cannot mint beyond reserve", async () => {
      await expect(
        rwa.mint(owner.address, ethers.parseEther("2000000"))
      ).to.be.revertedWith("Exceeds reserve limit");
    });
  });

  describe("Transfers", () => {
    beforeEach(async () => {
      await rwa.addToWhitelist(user1.address);
      await rwa.mint(owner.address, ethers.parseEther("100"));
    });
    it("allows transfer between whitelisted", async () => {
      await rwa.transfer(user1.address, ethers.parseEther("10"));
      expect(await rwa.balanceOf(user1.address)).to.equal(ethers.parseEther("10"));
    });
    it("blocks transfer to non-whitelisted", async () => {
      await expect(
        rwa.transfer(user2.address, ethers.parseEther("10"))
      ).to.be.revertedWith("Receiver not whitelisted");
    });
    it("blocks transfer from frozen account", async () => {
      await rwa.freezeAccount(owner.address);
      await expect(
        rwa.transfer(user1.address, ethers.parseEther("10"))
      ).to.be.revertedWith("Sender account is frozen");
    });
  });

  describe("Redeem", () => {
    it("whitelisted user can redeem", async () => {
      await rwa.mint(owner.address, ethers.parseEther("100"));
      await rwa.redeem(ethers.parseEther("40"));
      expect(await rwa.balanceOf(owner.address)).to.equal(ethers.parseEther("60"));
    });
    it("tracks total redemptions", async () => {
      await rwa.mint(owner.address, ethers.parseEther("100"));
      await rwa.redeem(ethers.parseEther("40"));
      expect(await rwa.totalRedemptions()).to.equal(ethers.parseEther("40"));
    });
  });

  describe("Oracle", () => {
    it("returns correct gold price", async () => {
      expect(await rwa.getAssetPrice()).to.equal(195000000000n);
    });
    it("price updates reflect in token", async () => {
      await feed.setPrice(200000000000n);
      expect(await rwa.getAssetPrice()).to.equal(200000000000n);
    });
  });

  describe("Pause", () => {
    it("admin can pause and unpause", async () => {
      await rwa.pause();
      expect(await rwa.paused()).to.equal(true);
      await rwa.unpause();
      expect(await rwa.paused()).to.equal(false);
    });
    it("blocks transfers when paused", async () => {
      await rwa.addToWhitelist(user1.address);
      await rwa.mint(owner.address, ethers.parseEther("100"));
      await rwa.pause();
      await expect(
        rwa.transfer(user1.address, ethers.parseEther("10"))
      ).to.be.reverted;
    });
  });
});
