# 💰 DeFi P2P Lending Vault

Welcome to a decentralized peer-to-peer lending platform on the Stacks blockchain! Borrowers can secure loans using blockchain-based collateral like STX or sBTC, while lenders earn interest without banks or middlemen. This solves the real-world problem of high fees, slow approvals, and limited access in traditional lending—empowering users with transparent, collateralized loans in under 10 minutes.

Built with Clarity smart contracts for secure, predictable execution on Bitcoin's secure layer.

## ✨ Features

🔒 **Collateralized Loans**: Lock STX or tokens as collateral to borrow instantly—no credit checks
📈 **Dynamic Interest Rates**: Lenders set rates; smart contracts auto-calculate based on supply/demand
⚡ **Flash Loans & Liquidations**: Borrow without collateral for arbitrage, or auto-liquidate undercollateralized loans
💳 **Escrow & Repayments**: Funds held in escrow until repaid; partial payments supported
🛡️ **Oracle Integration**: Real-time price feeds for collateral valuation (via off-chain oracles)
📊 **Dashboard Analytics**: Track loan health, APY, and portfolio via on-chain queries
🚫 **Anti-Front-Running**: Time-locked offers prevent MEV exploits
✅ **Multi-Asset Support**: Expandable to NFTs or other tokens as collateral

Powered by 8 Clarity smart contracts for modularity and security.

## 🛠 Smart Contracts Overview

This platform uses 8 interconnected Clarity contracts for robust, auditable lending:

1. **UserRegistry**: Manages user profiles, KYC-optional whitelisting, and wallet bindings.
2. **CollateralVault**: Handles deposits/withdrawals of STX/sBTC; enforces over-collateralization ratios (e.g., 150%).
3. **LoanFactory**: Creates new loan offers with terms (amount, duration, interest rate).
4. **MatchingEngine**: Matches borrower requests to lender offers using simple auction logic.
5. **EscrowManager**: Locks lender funds and releases on repayment or liquidation.
6. **InterestCalculator**: Computes accrued interest and fees using fixed/variable rate formulas.
7. **LiquidationModule**: Triggers sales of collateral if loan-to-value drops below threshold.
8. **OracleAdapter**: Interfaces with price oracles for asset valuations (e.g., STX/USD).

Contracts are deployed on mainnet/testnet with cross-contract calls for seamless interactions.

## 🔄 How It Works

**For Lenders**

- Deposit collateral (STX) into CollateralVault to earn yield or fund loans.
- Create a lending offer via LoanFactory: specify amount, min. interest rate, and duration.
- MatchingEngine pairs your offer with a borrower—funds move to EscrowManager.
- Earn interest automatically; withdraw principal + rewards post-repayment.
- Monitor via get-loan-status for real-time APY and health.

**For Borrowers**

- Lock collateral in CollateralVault (e.g., 1.5x loan value).
- Request a loan via LoanFactory: set desired amount and max rate.
- MatchingEngine approves and disburses from escrow—use funds off-chain.
- Repay principal + interest to EscrowManager before maturity.
- Retrieve collateral post-repayment; auto-liquidation if overdue.

**Liquidation Flow**

- OracleAdapter checks collateral value hourly.
- If LTV > 150%, LiquidationModule auctions collateral to cover debt.
- Surplus returned to borrower; penalties to liquidators as incentives.

Join the DeFi revolution—lend, borrow, and thrive on Bitcoin! 🌐