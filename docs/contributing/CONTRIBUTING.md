# Guia de Contribuição

## 🤝 Como Contribuir

### 1. Preparação

1. Fork o repositório
2. Clone seu fork: `git clone url-do-seu-fork`
3. Adicione o upstream: `git remote add upstream url-do-repo-original`

### 2. Desenvolvimento

1. Crie uma branch: `git checkout -b feature/sua-feature`
2. Faça suas alterações
3. Siga os padrões de código
4. Adicione testes
5. Atualize a documentação

### 3. Enviando Alterações

1. Commit suas mudanças: `git commit -m "feat: sua feature"`
2. Push para seu fork: `git push origin feature/sua-feature`
3. Abra um Pull Request

## 📝 Padrões de Código

### Commits

Seguimos o [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` Nova feature
- `fix:` Correção de bug
- `docs:` Documentação
- `style:` Formatação
- `refactor:` Refatoração
- `test:` Testes
- `chore:` Manutenção

### Estilo de Código

- Use TypeScript
- Siga o ESLint
- Mantenha 100% de coverage em novos códigos
- Documente funções e componentes

## 🧪 Testes

- Escreva testes unitários
- Adicione testes de integração
- Mantenha os testes atualizados

## 📚 Documentação

- Atualize o README se necessário
- Documente novas features
- Mantenha a documentação atualizada

## ⚡ Performance

- Otimize imports
- Use lazy loading
- Evite re-renders desnecessários
- Monitore o bundle size
