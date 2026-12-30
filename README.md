# GNotify Island

O GNotify Island reúne o ícone do aplicativo e o título de cada notificação em uma pequena ilha abaixo do relógio do GNOME.

![Ilustração de um lembrete de reunião na ilha compacta, abaixo do relógio](docs/compacta.webp)

**Passe o ponteiro sobre a ilha** para ler a mensagem e usar as ações que o aplicativo oferece. Quando o aviso desaparece, a barra volta ao normal.

![Ilustração do lembrete aberto com o horário da reunião e as opções Adiar e Abrir](docs/aberta.webp)

*As imagens são ilustrativas. As cores acompanham o tema e os botões variam conforme o aplicativo.*

Para rever os avisos, clique no relógio ou pressione **Super + V**. O modo **Não perturbe** continua funcionando e os alertas críticos aparecem por inteiro.

## Instalar

Você precisa do **GNOME 50 ou 51**. A extensão funciona sozinha, sem precisar instalar o DriveSync.

1. [Baixe o GNotify Island em ZIP](https://github.com/rafatosta/gnotify-island/archive/refs/heads/main.zip) e extraia o arquivo.
2. Abra a pasta **gnotify-island-main**, clique com o botão direito em um espaço vazio e escolha **Abrir no terminal**.
3. Cole o comando abaixo e pressione **Enter**.

```sh
bash gnotify.sh instalar
```

**Encerre a sessão e entre novamente.** Abra o aplicativo **Extensões** e ative **GNotify Island**.

Se você não tiver o aplicativo **Extensões**, abra um terminal após entrar novamente e execute este comando.

```sh
gnome-extensions enable gnotify-island@rtosta.com
```

## Experimentar

Com o modo **Não perturbe** desligado, envie um lembrete de teste pelo terminal. Passe o ponteiro sobre o aviso para ver os detalhes.

```sh
notify-send -i x-office-calendar "Reunião em 10 minutos" "Planejamento da semana · 14h"
```

## Desinstalar

Para voltar temporariamente aos avisos originais, desative **GNotify Island** no aplicativo **Extensões**.

Para remover a extensão, abra o terminal na pasta que você extraiu e execute o comando abaixo.

```sh
bash gnotify.sh remover
```

Se já apagou a pasta, você também pode remover a extensão pelo aplicativo **Extensões**.
