# ETF Portfolio Calculator

## 1. Project Overview

Build a modern, responsive, browser-based ETF Portfolio Calculator that helps individual investors maintain their desired portfolio allocation when making regular investments.

The primary purpose of the application is to calculate how newly deposited money should be distributed across existing ETF holdings to bring the portfolio as close as possible to its target allocation, without requiring the investor to sell existing assets.

The application should be simple, intuitive, visually appealing, and accessible to users without advanced financial knowledge.

This is initially a personal project and an experiment in AI-assisted software development. However, the application should be designed with sufficient quality and extensibility to potentially become a publicly available product in the future.

## 2. Target Audience

The application is intended for:

- Long-term individual ETF investors.
- Investors making regular monthly contributions.
- Investors following a predefined portfolio allocation strategy.
- Investors who prefer rebalancing through new contributions rather than selling existing holdings.
- Investors whose brokers support different fractional share trading capabilities.

The application should be designed for an international audience, with English as the default language.

## 3. Core User Story

As an investor, I want to enter my existing ETF holdings, define my desired portfolio allocation, and specify how much additional money I want to invest, so that the application calculates which ETFs I should purchase and in what quantities.

The recommended purchases should bring my portfolio as close as possible to my desired allocation while respecting my available investment budget and trading constraints.

## 4. Example Use Case

An investor has the following portfolio:

| ETF  | Current Value | Target Allocation | Fractional Shares |
|------|---------------|-------------------|-------------------|
| VUAA | 780,000 HUF   | 40%               | Supported         |
| NESG | 850,000 HUF   | 40%               | Not supported     |
| IDTP | 370,000 HUF   | 20%               | Supported         |

The investor wants to invest an additional 200,000 HUF.

The application should calculate the optimal distribution of the new investment across the three ETFs, taking into account their current values, target allocations, share prices, currency conversion rates, and fractional share restrictions.

The result should show:

- Recommended purchase amounts.
- Recommended share quantities.
- Remaining uninvested cash.
- Expected portfolio allocation after the purchases.

The application must not be limited to these specific ETFs or currencies.

## 5. MVP Functional Requirements

### 5.1 Portfolio Management

Users must be able to:

- Create and manage a portfolio.
- Add an arbitrary number of ETF holdings.
- Edit existing holdings.
- Remove holdings.
- Define a target allocation percentage for each ETF.
- Select a portfolio base currency.
- View the total current portfolio value.

Each ETF holding should contain:

- ETF ticker symbol.
- Optional ETF name.
- Number of shares currently owned.
- Current price per share.
- Trading currency.
- Target allocation percentage.
- Whether fractional share purchases are supported.
- Fractional share precision, where applicable.

The current market value of each holding should be calculated automatically.

### 5.2 Currency Management

The application must support portfolios containing ETFs traded in different currencies.

For the MVP:

- Exchange rates should be entered manually.
- Users should be able to select a portfolio base currency.
- All portfolio values should be converted into the selected base currency.
- Supported currencies should include at least USD, EUR, GBP, and HUF.
- Exchange rate direction must be clearly displayed to avoid ambiguity.

Automatic exchange rate retrieval is outside the initial scope.

### 5.3 Investment Calculator

Users must be able to enter the amount of additional money they want to invest.

The application should calculate:

- Current portfolio allocation.
- Target portfolio allocation.
- Current allocation deviation for each ETF.
- Recommended investment amount for each ETF.
- Recommended number of shares to purchase.
- Total investment amount.
- Remaining uninvested cash.
- Expected portfolio value after the purchases.
- Expected allocation after the purchases.
- Remaining deviation from the target allocation.

### 5.4 Allocation Optimization

The calculation engine is a critical part of the application.

It must satisfy the following requirements:

- Never exceed the available investment budget.
- Never recommend selling existing holdings.
- Never recommend negative purchase quantities.
- Respect whole-share restrictions.
- Respect fractional share precision.
- Account for currency conversion.
- Minimize the deviation between the resulting allocation and the target allocation.
- Handle situations where an ETF is already significantly overweight.
- Handle situations where the investment budget is insufficient to achieve the desired allocation.
- Handle situations where an entire share cannot be purchased.
- Return a valid result even when exact target allocation is mathematically impossible.

The optimization objective must be explicitly defined, documented, and covered by automated tests.

Minimizing allocation deviation should be the primary objective. Minimizing remaining uninvested cash should be a secondary objective when allocation outcomes are otherwise equivalent.

Do not assume that a simple proportional distribution algorithm is sufficient, especially when whole-share restrictions are involved.

Keep the calculation engine independent from the user interface so that it can be tested and reused separately.

### 5.5 Input Validation

The application must validate user input and provide clear error messages.

Validation should include:

- Target allocations must add up to 100%.
- Share quantities cannot be negative.
- Share prices must be positive.
- Exchange rates must be positive.
- Investment amounts cannot be negative.
- ETF ticker symbols cannot be empty.
- Whole-share holdings and purchases must respect their trading constraints.
- Invalid or incomplete input must not produce misleading calculation results.

### 5.6 Portfolio Visualization

Provide clear visual representations of:

- Current portfolio allocation.
- Target portfolio allocation.
- Expected portfolio allocation after investment.
- Allocation deviation.
- Recommended purchase distribution.

Use appropriate charts, tables, and summary cards.

The user should be able to understand the recommended purchases without interpreting complex financial formulas.

### 5.7 Local Data Persistence

Portfolio data and user preferences should be stored locally in the browser.

Requirements:

- Automatically save portfolio changes.
- Restore saved data when the application is reopened.
- Allow users to reset their portfolio.
- Provide a confirmation before destructive reset operations.
- Handle missing, invalid, or outdated stored data gracefully.
- Include a versioned storage format to support future migrations.

No backend or user authentication is required for the MVP.

## 6. User Interface and User Experience

The application should have a clean, modern financial dashboard appearance.

### Design Principles

- Responsive layout supporting desktop, tablet, and mobile browsers.
- Clear visual hierarchy.
- Minimal unnecessary complexity.
- Accessible colors and sufficient contrast.
- Consistent spacing and typography.
- Clear financial number formatting.
- Helpful empty states.
- Meaningful validation messages.
- Keyboard-accessible controls.

### Suggested Dashboard Sections

1. Portfolio overview.
2. ETF holdings.
3. Current and target allocation.
4. New investment input.
5. Recommended purchases.
6. Projected portfolio allocation.

Users should be able to modify their portfolio and immediately understand how the changes affect the calculation results.

## 7. Technical Stack

Use the following technologies unless a strong technical reason justifies an alternative:

| Technology            | Purpose                         |
|-----------------------|---------------------------------|
| React                 | User interface                  |
| TypeScript            | Programming language            |
| Vite                  | Build and development tooling   |
| Tailwind CSS          | Styling                         |
| Recharts              | Charts and visualizations       |
| Vitest                | Unit testing                    |
| React Testing Library | Component testing               |
| Playwright            | End-to-end testing              |
| ESLint                | Code quality                    |
| Prettier              | Code formatting                 |
| npm                   | Package management              |
| localStorage          | Local data persistence          |
| GitHub Pages          | Static website hosting          |

The application should run entirely on the client side and should be deployable as a static website, preferably using GitHub Pages.

Do not introduce a backend, database, authentication service, paid API, or unnecessary infrastructure.

## 8. Architecture and Code Quality

Follow pragmatic software engineering principles appropriate for a small, single-developer project.

Requirements:

- Enable TypeScript strict mode.
- Separate business logic from UI components.
- Keep financial calculations in pure, independently testable functions.
- Avoid unnecessary dependencies.
- Avoid premature abstractions and overengineering.
- Use clear and descriptive naming.
- Prefer small, focused components and functions.
- Avoid duplicated business logic.
- Handle errors explicitly.
- Use a reliable approach to financial arithmetic and rounding.
- Keep the architecture extensible without implementing speculative future features.

The project should remain easy to understand and maintain by a single developer.

## 9. Testing Requirements

### 9.1 Unit Tests

Prioritize comprehensive tests for the portfolio calculation engine.

Cover scenarios including:

- Empty portfolios.
- Single ETF portfolios.
- Multiple ETF portfolios.
- Already balanced portfolios.
- Overweight and underweight holdings.
- Zero investment budget.
- Small investment budgets.
- Large investment budgets.
- Whole-share-only purchases.
- Fractional share purchases.
- Mixed fractional and whole-share restrictions.
- Multiple currencies.
- Invalid target allocations.
- Rounding and precision issues.
- Insufficient budget to purchase a whole share.
- Cases where the exact target allocation cannot be achieved.

Verify that every valid recommendation respects the available budget and trading constraints.

### 9.2 Component Tests

Test important user interactions, input validation, and calculation result rendering.

### 9.3 End-to-End Tests

Use Playwright to cover the most important user journeys:

- Creating a portfolio.
- Adding and editing ETF holdings.
- Defining target allocations.
- Entering a new investment amount.
- Calculating recommended purchases.
- Reloading the application and restoring saved data.

Avoid excessive testing of trivial implementation details.

## 10. Development Workflow

This is a solo developer project.

Keep the development workflow simple:

- Use the existing Git repository.
- Work directly on the `main` branch.
- Do not create feature branches.
- Do not create pull requests.
- Do not introduce unnecessary project management tools.
- Keep changes small and understandable.
- Ask for approval before creating commits or pushing changes.
- Ask for approval before executing terminal commands.
- Run relevant tests, linting, and type checking before considering a task complete.

### Repository

https://github.com/levbalint/ai-test

### Development Environment

- Operating system: Windows
- IDE: Visual Studio Code
- AI coding assistant: Claude Code
- AI subscription: Claude Pro
- Runtime: Node.js
- Package manager: npm
- Version control: Git
- Repository hosting: GitHub
- Working directory: `D:\claude\ai-test`

## 11. Project Documentation

Create and maintain the following documentation during development:

### README.md

- Project overview.
- Installation instructions.
- Development commands.
- Testing instructions.
- Deployment instructions.

### CLAUDE.md

- Project-specific instructions.
- Architecture overview.
- Coding conventions.
- Testing requirements.
- Development workflow.
- Important constraints and decisions.

### docs/requirements.md

- Approved product requirements.
- Functional requirements.
- Non-functional requirements.
- MVP scope.

### docs/calculation-engine.md

- Financial calculation rules.
- Optimization objectives.
- Algorithm description.
- Assumptions.
- Limitations.
- Rounding and precision strategy.

Documentation should remain concise, useful, and consistent with the actual implementation.

## 12. Out of Scope for the MVP

Do not implement the following features unless explicitly requested later:

- User registration and authentication.
- Backend services.
- Cloud synchronization.
- Automatic ETF price retrieval.
- Automatic currency exchange rate retrieval.
- Broker integrations.
- Interactive Brokers API integration.
- Multiple portfolios.
- Tax calculations.
- Transaction fee optimization.
- Historical performance tracking.
- Dividend tracking.
- Long-term investment projections.
- Mobile application packaging.
- Subscription payments.
- Advertising.
- AI-powered financial recommendations.

The application is a mathematical portfolio allocation tool, not a financial advisory service.

## 13. Definition of Done

The MVP is considered complete when:

- [ ] Users can create and modify an ETF portfolio.
- [ ] Users can define target allocations.
- [ ] Users can enter a new investment budget.
- [ ] The calculation engine produces valid purchase recommendations.
- [ ] Whole-share and fractional share restrictions are respected.
- [ ] Currency conversion works correctly.
- [ ] Current and projected allocations are displayed clearly.
- [ ] Portfolio data persists across browser sessions.
- [ ] The application works on desktop and mobile browsers.
- [ ] Automated unit tests pass.
- [ ] Automated component tests pass.
- [ ] Automated end-to-end tests pass.
- [ ] Type checking passes.
- [ ] Linting passes.
- [ ] The production build succeeds.
- [ ] The application can be deployed as a static website.
- [ ] The documentation is complete and accurate.

## 14. Initial Instructions for Claude Code

**Do not start implementing the application immediately.**

First:

1. Inspect the existing repository and development environment.
2. Review and analyze these requirements.
3. Identify ambiguities, missing requirements, technical risks, and potential improvements.
4. Ask clarifying questions where necessary.
5. Propose a simple application architecture.
6. Propose an approach for the portfolio allocation optimization algorithm.
7. Explain how financial precision, currency conversion, and whole-share constraints will be handled.
8. Propose an initial UI structure.
9. Break down the implementation into small, independently verifiable milestones.
10. Present the implementation plan for my review.

Do not install dependencies, create or modify files, or begin implementation until I have reviewed and approved the plan.

Act as an experienced software engineer and technical partner.

Challenge requirements when appropriate, explain important trade-offs, and avoid unnecessary complexity.

Do not make significant product or architectural decisions without explaining the alternatives and obtaining approval.

The goal is not only to build a working application, but also to establish an effective and repeatable AI-assisted software development workflow.
