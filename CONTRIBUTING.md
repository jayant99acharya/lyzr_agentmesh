# Contributing to AgentMesh

Thank you for your interest in contributing to AgentMesh! This document provides guidelines for contributing to the project.

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Python 3.9+
- Docker & Docker Compose
- Neo4j Database
- Redis Cache

### Development Setup
1. Fork the repository
2. Clone your fork: `git clone https://github.com/your-username/agentmesh.git`
3. Install dependencies: `npm install`
4. Set up environment variables (see `.env.example`)
5. Start development: `npm run dev`

## 📋 Development Workflow

### Branch Naming Convention
- `feature/description` - New features
- `bugfix/description` - Bug fixes
- `hotfix/description` - Critical fixes
- `docs/description` - Documentation updates

### Commit Message Format
```
type(scope): description

[optional body]

[optional footer]
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

Example:
```
feat(agents): add LangChain integration support

- Implement LangChain agent adapter
- Add configuration validation
- Update documentation

Closes #123
```

## 🧪 Testing

### Running Tests
```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e
```

### Test Coverage
- Maintain minimum 80% code coverage
- Write unit tests for all new features
- Include integration tests for API endpoints
- Add E2E tests for critical user flows

## 📝 Code Standards

### TypeScript
- Use strict TypeScript configuration
- Provide proper type definitions
- Avoid `any` types when possible
- Use meaningful variable and function names

### Code Style
- Follow ESLint configuration
- Use Prettier for formatting
- Maximum line length: 100 characters
- Use meaningful comments for complex logic

### API Design
- Follow RESTful conventions
- Use proper HTTP status codes
- Implement comprehensive error handling
- Include request/response validation

## 🔍 Code Review Process

### Pull Request Guidelines
1. **Title**: Clear, descriptive title
2. **Description**: Explain what and why
3. **Testing**: Include test results
4. **Documentation**: Update relevant docs
5. **Breaking Changes**: Clearly mark any breaking changes

### Review Checklist
- [ ] Code follows style guidelines
- [ ] Tests pass and coverage is maintained
- [ ] Documentation is updated
- [ ] No security vulnerabilities
- [ ] Performance impact considered
- [ ] Backward compatibility maintained

## 🏗️ Architecture Guidelines

### Backend Structure
```
backend/
├── src/
│   ├── agents/          # Agent integration layer
│   ├── core/            # Core AgentMesh engine
│   ├── routes/          # API endpoints
│   ├── services/        # Business logic
│   ├── middleware/      # Express middleware
│   ├── types/           # TypeScript definitions
│   └── utils/           # Utility functions
```

### Frontend Structure
```
frontend/
├── src/
│   ├── components/      # Reusable components
│   ├── pages/           # Page components
│   ├── hooks/           # Custom React hooks
│   ├── services/        # API services
│   ├── types/           # TypeScript definitions
│   └── utils/           # Utility functions
```

## 🔒 Security Guidelines

### Data Protection
- Never commit sensitive data (API keys, passwords)
- Use environment variables for configuration
- Implement proper input validation
- Follow OWASP security guidelines

### Privacy Compliance
- Implement data governance controls
- Support GDPR/CCPA requirements
- Provide data deletion capabilities
- Maintain audit logs

## 📚 Documentation

### Required Documentation
- API documentation (OpenAPI/Swagger)
- Code comments for complex logic
- README updates for new features
- Architecture decision records (ADRs)

### Documentation Standards
- Use clear, concise language
- Include code examples
- Provide setup instructions
- Document breaking changes

## 🐛 Bug Reports

### Bug Report Template
```markdown
**Bug Description**
Clear description of the bug

**Steps to Reproduce**
1. Step one
2. Step two
3. Step three

**Expected Behavior**
What should happen

**Actual Behavior**
What actually happens

**Environment**
- OS: [e.g., macOS 12.0]
- Node.js: [e.g., 18.17.0]
- Browser: [e.g., Chrome 115.0]

**Additional Context**
Screenshots, logs, etc.
```

## 💡 Feature Requests

### Feature Request Template
```markdown
**Feature Description**
Clear description of the proposed feature

**Use Case**
Why is this feature needed?

**Proposed Solution**
How should this feature work?

**Alternatives Considered**
Other approaches considered

**Additional Context**
Mockups, examples, etc.
```

## 🎯 Performance Guidelines

### Backend Performance
- Implement caching strategies
- Optimize database queries
- Use connection pooling
- Monitor memory usage

### Frontend Performance
- Implement code splitting
- Optimize bundle size
- Use React.memo for expensive components
- Implement virtual scrolling for large lists

## 🚀 Release Process

### Version Numbering
Follow Semantic Versioning (SemVer):
- `MAJOR.MINOR.PATCH`
- Major: Breaking changes
- Minor: New features (backward compatible)
- Patch: Bug fixes (backward compatible)

### Release Checklist
- [ ] All tests pass
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Version bumped
- [ ] Security scan completed
- [ ] Performance benchmarks run

## 📞 Getting Help

### Communication Channels
- GitHub Issues: Bug reports and feature requests
- GitHub Discussions: General questions and ideas
- Discord: Real-time chat and support
- Email: security@agentmesh.dev (security issues)

### Maintainers
- [@maintainer1](https://github.com/maintainer1) - Core maintainer
- [@maintainer2](https://github.com/maintainer2) - Frontend specialist
- [@maintainer3](https://github.com/maintainer3) - Backend specialist

## 📄 License

By contributing to AgentMesh, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing to AgentMesh! 🚀