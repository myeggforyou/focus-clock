# Foco Estudos

Cronômetro Pomodoro com lista de tarefas, para Windows. Tudo roda e fica guardado só no seu computador, sem conta e sem internet.

## Como usar

Você precisa do Windows 10 ou 11, do Google Chrome ou Microsoft Edge e do [SDK do .NET 9](https://dotnet.microsoft.com/download/dotnet/9.0). Na pasta do projeto, compile:

    dotnet build src\FocoEstudos.csproj -c Release -o app

Depois abra `app\FocoEstudos.exe`.

## Modos de estudo

Cada tarefa tem um modo: **Pomodoro** (contagem regressiva, com alarme e pausas) ou **Cronômetro** (conta a partir de 00:00, sem alarme, até você parar). O tempo do cronômetro entra no foco, mas não conta como pomodoro. Escolha ao criar a tarefa e mude quando quiser em Modo de estudo, nos detalhes dela. Trocar no meio da contagem não perde nem repete tempo nos relatórios.

## Pastas

- `app`: o programa pronto, criado ao compilar. Não vai para o repositório.
- `dados`: criada no primeiro uso. `dados.json` tem tudo, e `copia-AAAA-MM-DD.json` são as cópias diárias. Para backup, copie esta pasta. Ela tem seus registros pessoais e não vai para o repositório.
- `src`: o código. `Program.cs` é a casca e `web` é a interface.

A janela é desenhada pelo Chrome (ou Edge) já instalado, com um perfil separado em `dados\janela`.
