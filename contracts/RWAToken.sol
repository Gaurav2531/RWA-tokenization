// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

interface IPriceFeed {
    function getLatestPrice() external view returns (int256);
}

/// @title RWAToken — Real World Asset Gold Token
/// @notice 1 RWAG = 1 gram of gold
/// @dev ERC20 with KYC whitelist, freeze, forced transfer, reserve proof
contract RWAToken is ERC20, Ownable, Pausable {

    // ── Compliance ────────────────────────────────────────────────
    mapping(address => bool) public whitelist;
    mapping(address => bool) public frozen;

    // ── Asset ─────────────────────────────────────────────────────
    IPriceFeed public priceFeed;
    string public assetURI;          // IPFS link to legal documents
    string public assetType;         // "Gold"
    uint256 public totalReserve;     // Max tokens tied to real asset

    // ── Stats ─────────────────────────────────────────────────────
    uint256 public totalRedemptions;
    uint256 public totalWhitelisted;

    // ── Events ────────────────────────────────────────────────────
    event Whitelisted(address indexed user);
    event RemovedFromWhitelist(address indexed user);
    event AccountFrozen(address indexed user);
    event AccountUnfrozen(address indexed user);
    event RedemptionRequested(
        address indexed user,
        uint256 amount,
        uint256 timestamp
    );
    event ForcedTransfer(
        address indexed from,
        address indexed to,
        uint256 amount
    );
    event ReserveUpdated(uint256 oldReserve, uint256 newReserve);
    event AssetURIUpdated(string newURI);

    // ── Constructor ───────────────────────────────────────────────
    constructor(
        string memory _assetType,
        string memory _assetURI,
        address _priceFeed,
        uint256 _initialReserve
    ) ERC20("RWA Gold Token", "RWAG") Ownable(msg.sender) {
        assetType    = _assetType;
        assetURI     = _assetURI;
        priceFeed    = IPriceFeed(_priceFeed);
        totalReserve = _initialReserve;

        // Auto whitelist deployer
        whitelist[msg.sender] = true;
        totalWhitelisted = 1;
        emit Whitelisted(msg.sender);
    }

    // ── Modifiers ─────────────────────────────────────────────────
    modifier onlyWhitelisted(address user) {
        require(whitelist[user], "Address not KYC whitelisted");
        _;
    }

    modifier notFrozen(address user) {
        require(!frozen[user], "Account is frozen");
        _;
    }

    // ── Admin: KYC ────────────────────────────────────────────────

    function addToWhitelist(address user)
        external
        onlyOwner
    {
        require(!whitelist[user], "Already whitelisted");
        whitelist[user] = true;
        totalWhitelisted++;
        emit Whitelisted(user);
    }

    function removeFromWhitelist(address user)
        external
        onlyOwner
    {
        require(whitelist[user], "Not whitelisted");
        whitelist[user] = false;
        totalWhitelisted--;
        emit RemovedFromWhitelist(user);
    }

    function batchWhitelist(address[] calldata users)
        external
        onlyOwner
    {
        for (uint256 i = 0; i < users.length; i++) {
            if (!whitelist[users[i]]) {
                whitelist[users[i]] = true;
                totalWhitelisted++;
                emit Whitelisted(users[i]);
            }
        }
    }

    // ── Admin: Freeze ─────────────────────────────────────────────

    function freezeAccount(address user)
        external
        onlyOwner
    {
        require(!frozen[user], "Already frozen");
        frozen[user] = true;
        emit AccountFrozen(user);
    }

    function unfreezeAccount(address user)
        external
        onlyOwner
    {
        require(frozen[user], "Not frozen");
        frozen[user] = false;
        emit AccountUnfrozen(user);
    }

    // ── Admin: Mint & Reserve ─────────────────────────────────────

    function mint(address to, uint256 amount)
        external
        onlyOwner
        onlyWhitelisted(to)
    {
        require(
            totalSupply() + amount <= totalReserve,
            "Exceeds reserve limit"
        );
        _mint(to, amount);
    }

    function updateReserve(uint256 _newReserve)
        external
        onlyOwner
    {
        require(
            _newReserve >= totalSupply(),
            "Reserve cannot be below current supply"
        );
        emit ReserveUpdated(totalReserve, _newReserve);
        totalReserve = _newReserve;
    }

    function setAssetURI(string memory _uri)
        external
        onlyOwner
    {
        assetURI = _uri;
        emit AssetURIUpdated(_uri);
    }

    // ── Admin: Emergency ──────────────────────────────────────────

    function forcedTransfer(
        address from,
        address to,
        uint256 amount
    )
        external
        onlyOwner
        onlyWhitelisted(to)
    {
        require(balanceOf(from) >= amount, "Insufficient balance");
        _transfer(from, to, amount);
        emit ForcedTransfer(from, to, amount);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // ── User: Redeem ──────────────────────────────────────────────

    /// @notice Burn tokens to request real gold redemption
    /// @dev Admin processes physical gold release off-chain
    function redeem(uint256 amount)
        external
        whenNotPaused
        onlyWhitelisted(msg.sender)
        notFrozen(msg.sender)
    {
        require(balanceOf(msg.sender) >= amount, "Insufficient balance");
        _burn(msg.sender, amount);
        totalRedemptions += amount;
        emit RedemptionRequested(msg.sender, amount, block.timestamp);
    }

    // ── View ──────────────────────────────────────────────────────

    function getAssetPrice() public view returns (int256) {
        return priceFeed.getLatestPrice();
    }

    function getUserInfo(address user)
        external
        view
        returns (
            bool isWhitelisted,
            bool isFrozen,
            uint256 balance
        )
    {
        return (
            whitelist[user],
            frozen[user],
            balanceOf(user)
        );
    }

    function getTokenInfo()
        external
        view
        returns (
            string memory _assetType,
            string memory _assetURI,
            uint256 _totalSupply,
            uint256 _totalReserve,
            uint256 _totalRedemptions,
            uint256 _totalWhitelisted,
            int256  _assetPrice,
            bool    _paused
        )
    {
        return (
            assetType,
            assetURI,
            totalSupply(),
            totalReserve,
            totalRedemptions,
            totalWhitelisted,
            getAssetPrice(),
            paused()
        );
    }

    // ── Internal: Compliance Hook ─────────────────────────────────

    /// @dev Runs on every transfer, mint, burn
   function _update(
    address from,
    address to,
    uint256 amount
) internal override whenNotPaused {
    if (from != address(0)) {
        require(!frozen[from], "Sender account is frozen");
    }
    if (to != address(0)) {
        require(!frozen[to],   "Receiver account is frozen");
        require(whitelist[to], "Receiver not whitelisted");
    }
    super._update(from, to, amount);
}
}
