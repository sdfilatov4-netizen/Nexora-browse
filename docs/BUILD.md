# Сборка Nexoraа

[На главную](../README.md) · [Настройка браузера](GUIDE.md)

## Требования

- Windows x64 и [SDK .NET 10](https://dotnet.microsoft.com/download/dotnet/10.0). Для этого выпуска использован SDK 10.0.405. Версия указана в [global.json](../global.json).
- Доступ к NuGet при первом восстановлении зависимостей.
- Для запуска и тестов нужен [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/#download-section).

## Собрать один EXE

Распакуйте исходники и откройте PowerShell в папке с `Nexora.csproj`. Выполните команды по очереди.

```powershell
dotnet restore Nexora.csproj -r win-x64 --locked-mode
dotnet publish Nexora.csproj -c Release -r win-x64 --self-contained true --no-restore -o .\out
Copy-Item -LiteralPath .\out\Nexora.exe -Destination .\Nexora.exe
```

Запустите `Nexora.exe` двойным щелчком. XML-файлы в папке `out` содержат справку SDK, для запуска они не нужны. Интерфейс, изображения, шрифт, лицензии и фильтры встроены в приложение. Настройки пользователя хранятся отдельно.

## Проверить

Закройте предыдущий тестовый экземпляр. Следующая команда запустит тест в отдельном временном профиле, откроет окно и дождётся его закрытия. Для сетевой проверки используется example.com.

```powershell
$check = Start-Process -FilePath .\Nexora.exe -ArgumentList '--smoke' -PassThru -Wait
$check.ExitCode
Get-Content .\smoke.log -Tail 1
```

Ожидаемый результат — код 0 и строка `PASS`. Снимки экрана появятся в `preview`. Для проверки непрерывного движения контуров запустите приложение с параметром `--frames`, результат будет записан в `frames.json`. Для замеров памяти используйте `--bench`.

## Где что лежит

| Путь | Содержимое |
| --- | --- |
| `Program.cs`, `Browser.cs`, `Startup.cs`, `Greeting.cs` | Запуск, профиль, основное окно и приветствие |
| `Tabs.cs`, `Memory.cs`, `Downloads.cs` | Страницы, фоновые вкладки и загрузки |
| `ui/` | HTML, CSS, JavaScript, обои, иконка и шрифт |
| `Shield.cs`, `filters/` | Блокировка рекламы и исходные списки |
| `Smoke.cs`, `Benchmark.cs`, `FrameTest.cs` | Автоматические проверки |
| `licenses/` | Уведомления о сторонних компонентах |

Node.js требуется только для изменения фильтров. Готовые правила уже включены в исходники. Для повторной генерации выполните `node filters/build.cjs` и пересоберите приложение. При обновлении списков актуализируйте [сведения об источниках](../filters/NOTICE.md).

## Подготовить выпуск

Сценарий [package.ps1](../scripts/package.ps1) использует Git и PowerShell. Проверьте подготовленные изменения через `git diff --cached --stat`. Запустите `.\scripts\package.ps1` из корня репозитория. Сценарий берёт исходники из индекса Git, собирает приложение из распакованного архива и создаёт файлы в папке `publish`. Он ничего не отправляет на GitHub.
