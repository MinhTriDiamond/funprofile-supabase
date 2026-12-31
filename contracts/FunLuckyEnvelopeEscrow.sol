// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Minimal {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

/// @title FunLuckyEnvelopeEscrow
/// @notice Escrow CAMLY/USDT cho Bao Lì Xì. CHƯA deploy; cần testnet, audit và bé Trí duyệt.
/// @dev Preselected claim trực tiếp bằng ví người nhận. Trang chủ/LoveHUB claim bằng
/// voucher EIP-712 do backend ký sau kiểm tra profile, eligibility và chống bot.
contract FunLuckyEnvelopeEscrow {
    enum Scope { Homepage, LoveHub, Preselected }
    struct Round {
        address sender; address usdtToken; address camlyToken;
        uint256 totalUsdt; uint256 totalCamly;
        uint256 remainingUsdt; uint256 remainingCamly;
        uint32 envelopeCount; uint32 claimedCount; uint64 expiresAt;
        Scope scope; bytes32 metadataHash; bool refunded;
    }
    struct Preselected { uint256 usdtAmount; uint256 camlyAmount; bool exists; bool claimed; }

    address public immutable voucherSigner;
    address public guardian;
    bool public paused;
    uint256 public nextRoundId = 1;
    mapping(uint256 => Round) public rounds;
    mapping(uint256 => mapping(address => Preselected)) public preselected;
    mapping(uint256 => mapping(address => bool)) public walletClaimed;
    mapping(uint256 => mapping(bytes32 => bool)) public profileClaimed;
    mapping(uint256 => bool) public voucherNonceUsed;
    mapping(address => mapping(uint256 => uint8)) public roundsPerUtcDay;

    event RoundCreated(uint256 indexed roundId, address indexed sender, uint32 envelopeCount, uint256 totalUsdt, uint256 totalCamly, uint64 expiresAt);
    event Claimed(uint256 indexed roundId, address indexed recipient, uint256 usdtAmount, uint256 camlyAmount);
    event Refunded(uint256 indexed roundId, address indexed sender, uint256 usdtAmount, uint256 camlyAmount);
    event Paused(bool paused);

    modifier notPaused() { require(!paused, "paused"); _; }
    modifier onlyGuardian() { require(msg.sender == guardian, "guardian"); _; }

    constructor(address signer, address guardian_) {
        require(signer != address(0) && guardian_ != address(0), "zero");
        voucherSigner = signer; guardian = guardian_;
    }
    function setPaused(bool value) external onlyGuardian { paused = value; emit Paused(value); }

    function createRound(
        address usdtToken, address camlyToken, uint256 totalUsdt, uint256 totalCamly,
        uint32 envelopeCount, uint64 expiresAt, Scope scope, bytes32 metadataHash,
        address[] calldata recipients, uint256[] calldata usdtAmounts, uint256[] calldata camlyAmounts
    ) external notPaused returns (uint256 roundId) {
        require(envelopeCount > 0 && envelopeCount <= 999, "count");
        require(totalUsdt > 0 || totalCamly > 0, "amount");
        require(expiresAt > block.timestamp && expiresAt <= block.timestamp + 30 days, "expiry");
        uint256 day = block.timestamp / 1 days;
        require(roundsPerUtcDay[msg.sender][day] < 3, "daily limit");
        roundsPerUtcDay[msg.sender][day]++;

        if (scope == Scope.Preselected) {
            require(recipients.length == envelopeCount && usdtAmounts.length == envelopeCount && camlyAmounts.length == envelopeCount, "recipients");
            uint256 sumUsdt; uint256 sumCamly;
            roundId = nextRoundId;
            for (uint256 i = 0; i < recipients.length; i++) {
                address recipient = recipients[i];
                require(recipient != address(0) && recipient != msg.sender, "recipient");
                require(!preselected[roundId][recipient].exists, "duplicate recipient");
                require(usdtAmounts[i] > 0 || camlyAmounts[i] > 0, "empty envelope");
                preselected[roundId][recipient] = Preselected(usdtAmounts[i], camlyAmounts[i], true, false);
                sumUsdt += usdtAmounts[i]; sumCamly += camlyAmounts[i];
            }
            require(sumUsdt == totalUsdt && sumCamly == totalCamly, "sum mismatch");
        } else {
            require(recipients.length == 0 && usdtAmounts.length == 0 && camlyAmounts.length == 0, "open scope arrays");
            roundId = nextRoundId;
        }
        nextRoundId++;
        rounds[roundId] = Round(msg.sender, usdtToken, camlyToken, totalUsdt, totalCamly,
            totalUsdt, totalCamly, envelopeCount, 0, expiresAt, scope, metadataHash, false);
        if (totalUsdt > 0) {
            require(usdtToken != address(0), "usdt token");
            require(IERC20Minimal(usdtToken).transferFrom(msg.sender, address(this), totalUsdt), "usdt transfer");
        }
        if (totalCamly > 0) {
            require(camlyToken != address(0), "camly token");
            require(IERC20Minimal(camlyToken).transferFrom(msg.sender, address(this), totalCamly), "camly transfer");
        }
        emit RoundCreated(roundId, msg.sender, envelopeCount, totalUsdt, totalCamly, expiresAt);
    }

    function claimPreselected(uint256 roundId) external notPaused {
        Round storage r = rounds[roundId];
        Preselected storage p = preselected[roundId][msg.sender];
        require(r.scope == Scope.Preselected && p.exists && !p.claimed, "not eligible");
        p.claimed = true;
        _pay(roundId, r, msg.sender, p.usdtAmount, p.camlyAmount);
    }

    function claimWithVoucher(
        uint256 roundId, bytes32 profileIdHash, uint256 usdtAmount, uint256 camlyAmount,
        uint256 nonce, uint64 deadline, bytes calldata signature
    ) external notPaused {
        Round storage r = rounds[roundId];
        require(r.scope != Scope.Preselected, "preselected");
        require(deadline >= block.timestamp && !voucherNonceUsed[nonce], "voucher expiry/nonce");
        require(!profileClaimed[roundId][profileIdHash], "profile claimed");
        bytes32 digest = keccak256(abi.encodePacked(
            "\x19Ethereum Signed Message:\n32",
            keccak256(abi.encode(address(this), block.chainid, roundId, msg.sender, profileIdHash, usdtAmount, camlyAmount, nonce, deadline))
        ));
        require(_recover(digest, signature) == voucherSigner, "bad voucher");
        voucherNonceUsed[nonce] = true;
        profileClaimed[roundId][profileIdHash] = true;
        _pay(roundId, r, msg.sender, usdtAmount, camlyAmount);
    }

    function refundExpired(uint256 roundId) external {
        Round storage r = rounds[roundId];
        require(msg.sender == r.sender && block.timestamp > r.expiresAt && !r.refunded, "refund locked");
        r.refunded = true;
        uint256 usdt = r.remainingUsdt; uint256 camly = r.remainingCamly;
        r.remainingUsdt = 0; r.remainingCamly = 0;
        if (usdt > 0) require(IERC20Minimal(r.usdtToken).transfer(r.sender, usdt), "usdt refund");
        if (camly > 0) require(IERC20Minimal(r.camlyToken).transfer(r.sender, camly), "camly refund");
        emit Refunded(roundId, r.sender, usdt, camly);
    }

    function _pay(uint256 roundId, Round storage r, address recipient, uint256 usdt, uint256 camly) internal {
        require(r.sender != address(0) && !r.refunded && block.timestamp <= r.expiresAt, "round closed");
        require(recipient != r.sender, "self claim");
        require(!walletClaimed[roundId][recipient], "wallet claimed");
        require(r.claimedCount < r.envelopeCount, "sold out");
        require(usdt > 0 || camly > 0, "empty");
        require(usdt <= r.remainingUsdt && camly <= r.remainingCamly, "insufficient escrow");
        // Bao cuối phải nhận toàn bộ phần còn lại, không để tiền kẹt.
        if (r.claimedCount + 1 == r.envelopeCount) {
            require(usdt == r.remainingUsdt && camly == r.remainingCamly, "last envelope remainder");
        }
        walletClaimed[roundId][recipient] = true;
        r.claimedCount++; r.remainingUsdt -= usdt; r.remainingCamly -= camly;
        if (usdt > 0) require(IERC20Minimal(r.usdtToken).transfer(recipient, usdt), "usdt claim");
        if (camly > 0) require(IERC20Minimal(r.camlyToken).transfer(recipient, camly), "camly claim");
        emit Claimed(roundId, recipient, usdt, camly);
    }

    function _recover(bytes32 digest, bytes calldata sig) internal pure returns (address) {
        require(sig.length == 65, "sig length");
        bytes32 r; bytes32 s; uint8 v;
        assembly { r := calldataload(sig.offset) s := calldataload(add(sig.offset, 32)) v := byte(0, calldataload(add(sig.offset, 64))) }
        if (v < 27) v += 27;
        require(v == 27 || v == 28, "sig v");
        return ecrecover(digest, v, r, s);
    }
}
