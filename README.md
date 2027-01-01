<p align="center"><img src="marca/banner.svg" alt="ClaudEco: rodízio das contas e dos assentos do Claude" width="880"></p>

<p align="center">
  <a href="https://github.com/tiecoeletrica/account-rotation-releases/releases/latest"><img alt="Versão" src="https://img.shields.io/github/v/release/tiecoeletrica/account-rotation-releases?label=vers%C3%A3o&color=0B3E7B&style=flat-square"></a>
  <img alt="Windows e macOS" src="https://img.shields.io/badge/Windows%20%7C%20macOS-0E8230?style=flat-square">
</p>

O ClaudEco reveza as contas do Claude da equipe da Ecoelétrica: quando uma chega no limite, o assento e o login passam para outra, no Claude Code, no Claude Desktop e no claude.ai do Chrome.

Este repositório só distribui o app. O código fica no repositório privado, e as versões saem nas [Releases](https://github.com/tiecoeletrica/account-rotation-releases/releases).

## Instalar

Uma vez só, sem precisar de administrador. O instalador baixa o Node e o app e, se faltar, instala o Google Chrome. No fim, cria o atalho **ClaudEco** e abre o app.

**Windows** (PowerShell):

```powershell
irm https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/install.ps1 | iex
```

**Mac** (Terminal):

```bash
curl -fsSL https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/install.sh | bash
```

Depois disso, é só abrir pelo atalho. O app se atualiza sozinho ao abrir, e fechar a janela fecha tudo. Rodar o instalador de novo conserta a instalação sem apagar nada.

## Desinstalar

Pelo próprio app: **Desinstalar**, no rodapé. Sai o app, as contas e os logins que ele guardou. O login do Claude Code e do Claude Desktop continua, e a extensão sai à mão, em `chrome://extensions`.

Sem abrir o app, o mesmo pelo terminal.

**Windows** (PowerShell):

```powershell
irm https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/uninstall.ps1 | iex
```

**Mac** (Terminal):

```bash
curl -fsSL https://raw.githubusercontent.com/tiecoeletrica/account-rotation-releases/main/uninstall.sh | bash
```

<!-- estatisticas:inicio -->
## Uso

![Downloads por mês](estatisticas/grafico.svg)

![Usuários estimados por versão](estatisticas/versoes.svg)

<details>
<summary>Números por mês</summary>

| Mês | Instalações | Atualizações | Até a 1.9.7 | Total |
| --- | ---: | ---: | ---: | ---: |
| jan/27 | 0 | 0 | 0 | **0** |
| dez/26 | 4 | 7 | 18 | **29** |
| nov/26 | 0 | 0 | 105 | **105** |

</details>

Contado pelos downloads das Releases, então inclui testes e reinstalações. Cada instalação baixa o `instalacao.txt` e o zip, cada atualização baixa só o zip.
Até a 1.9.7 não havia o contador, por isso instalações e atualizações aparecem juntas. Atualizado em 31/12/2026.
<!-- estatisticas:fim -->
