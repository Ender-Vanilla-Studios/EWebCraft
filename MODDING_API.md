# EWebCraft — Документация по API моддинга

EWebCraft — браузерный клиент Minecraft. В игре встроена система модов (клиентских скриптов), которые могут добавлять свой скрипт в главный поток, глобальные CSS-стили, бэкенд рендеринга (three.js) и серверный плагин, а также внедрять React-компоненты в интерфейс.

> ⚠️ **Внимание:** этот файл documentation-only. Исходный код игры не изменялся. Все нижеописанное получено исключительно из чтения исходников (`src/clientMods.ts`, `src/globals.js`, `src/globals.d.ts`, `src/react/extendableSystem.tsx`, `src/controls.ts`, `src/globalState.ts`, `src/customChannels.ts` и др.).

---

## Оглавление

1. [Как устроен мод в EWebCraft](#как-устроен-мод)
2. [Структура мода (ClientMod)](#структура-мода-clientmod)
3. [Куда класть мод и как его подключить](#куда-класть-мод)
4. [Инициализация мода и точка входа](#инициализация-мода)
5. [Глобальные переменные и объекты (`window`)](#глобальные-переменные)
6. [API объекта `window.mcraft`](#api-window-mcraft)
7. [События (`customEvents`)](#события-customevents)
8. [Работа с ботом/игроком (`bot`)](#работа-с-ботом)
9. [Работа с миром и блоками](#работа-с-миром)
10. [Чат и команды](#чат-и-команды)
11. [Интерфейс (UI) и внедрение React-компонентов](#интерфейс-ui)
12. [Модальные окна и уведомления](#модальные-окна-и-уведомления)
13. [Рендер и кадр (`beforeRenderFrame`, `THREE`)](#рендер-и-кадр)
14. [Обмен данными с сервером (каналы)](#обмен-данными-с-сервером)
15. [Настройки мода](#настройки-мода)
16. [Примеры модов](#примеры-модов)
17. [Отладка и советы](#отладка)

---

<a id="как-устроен-мод"></a>
## 1. Как устроен мод в EWebCraft

Мод в EWebCraft — это набор данных, описываемых интерфейсом `ClientMod`, который хранится в локальной базе IndexedDB (`mods-db`) и загружается при старте клиента. У одного мода может быть до четырёх компонентов:

| Компонент | Поле в `ClientMod` | Что делает |
|-----------|-------------------|------------|
| Главный скрипт (главный поток) | `scriptMainUnstable` | JS-модуль, выполняется в главном потоке браузера. Имеет доступ к `window`, `bot`, `appViewer`, React и другим глобальным объектам. |
| Глобальные стили | `stylesGlobal` | CSS, вставляется в `<head>` при активации мода. |
| Бэкенд рендеринга | `threeJsBackend` | JS-модуль для three.js рендеринга. |
| Серверный плагин | `serverPlugin` | JS-код, который передаётся на встроенный локальный сервер (flying-squid). |

Каждый мод имеет уникальный идентификатор `name` (формат рекомендуется `owner.name`, например `mymod.hello`), версию `version`, опциональные `settings` и `actionsMain`.

За загрузку и активацию модов отвечает модуль `src/clientMods.ts`. Активированные моды попадают в глобальный объект `window.loadedMods` (ключ — имя мода, значение — объект с загруженными модулями).

---

<a id="структура-мода-clientmod"></a>
## 2. Структура мода (ClientMod)

```ts
interface ClientMod {
  name: string;              // уникальный идентификатор, например "myauthor.helloworld"
  version: string;           // версия, например "1.0.0"
  enabled?: boolean;         // включён ли мод по умолчанию

  scriptMainUnstable?: string;  // исходный код главного скрипта (строка JS)
  serverPlugin?: string;        // исходный код серверного плагина (строка JS)
  stylesGlobal?: string;        // глобальный CSS (строка)
  threeJsBackend?: string;      // бэкенд рендеринга three.js (строка JS)

  requiresNetwork?: boolean;
  fullyOffline?: boolean;
  description?: string;
  author?: string;
  section?: string;
  autoUpdateOverride?: boolean;
  lastUpdated?: number;
  wasModifiedLocally?: boolean;

  settings?: ModSettingsDict;   // настройки мода
  actionsMain?: Record<string, ModAction>; // действия мода
}
```

### Настройки мода (`ModSetting`)

```ts
interface ModSetting {
  label?: string;               // подпись в интерфейсе
  type: 'toggle' | 'choice' | 'input' | 'slider';
  hidden?: boolean;
  values?: string[];            // варианты для choice / slider
  inputType?: string;           // тип input для 'input'
  hint?: string;                // подсказка
  default?: any;                // значение по умолчанию
}
```

### Действие мода (`ModAction`)

```ts
interface ModAction {
  method?: string;      // имя метода для вызова
  label?: string;       // подпись кнопки
  gameGlobal?: boolean; // по умолчанию false
  onlyForeground?: boolean; // по умолчанию false
}
```

Настройки хранятся в `localStorage` под ключом `mod-${имямода}-${ключНастройки}` и доступны моду через прокси-объект `settings`, который передаётся в точку входа.

---

<a id="куда-класть-мод"></a>
## 3. Куда класть мод и как его подключить

В EWebCraft нет одной «папки с модами» в файловой системе (игра работает в браузере). Моды подключаются одним из трёх способов:

### Способ А — через репозиторий `mcraft-repo.json` (рекомендуемый для распространения)

Мод publishing-репозиторий — это HTTP(S)-адрес, по которому лежит файл `mcraft-repo.json`. Пример структуры репозитория:

```
https://raw.githubusercontent.com/owner/repo-name/master/mcraft-repo.json
```

Файл `mcraft-repo.json`:

```json
{
  "name": "Мой репозиторий модов",
  "description": "Коллекция клиентских модов для EWebCraft",
  "packages": [
    {
      "name": "myauthor.helloworld",
      "version": "1.0.0",
      "description": "Приветственный мод",
      "author": "myauthor",
      "scriptMainUnstable": true,
      "stylesGlobal": true,
      "enabled": true
    }
  ]
}
```

В репозитории поля `scriptMainUnstable`, `stylesGlobal`, `threeJsBackend`, `serverPlugin` — это **флаги** (`boolean`), сообщающие клиенту, какие компоненты у мода есть. При активации клиент скачивает исходный код этих компонентов по путям:
- `global.css` — для `stylesGlobal`
- `mainUnstable.js` — для `scriptMainUnstable`
- `three.js` — для `threeJsBackend`
- `serverPlugin.js` — для `serverPlugin`

Путь к файлу формируется как `${repo.url}/${prefix}/${имямода}/${файл}`. Если `prefix === false`, используется только короткое имя мода (без владельца).

Подключить репозиторий можно через интерфейс «Моды» в игре (кнопка «Добавить репозиторий»).

### Способ Б — через родительский фрейм (`parentFrameMods`)

Если EWebCraft встроен в другой сайт через `<iframe>`, родительская страница может передать список модов через `postMessage`. Для этого в URL клиента добавляется параметр `parentFrameMods=1` (или `true`). Родитель должен ответить на сообщение `{ type: 'mwc:modsRequest' }` сообщением `{ type: 'mwc:modsResponse', mods: [...] }`.

### Способ В — вручную через консоль браузера (только для отладки)

Вы можете запустить код мода в консоли разработчика (F12 → Console) после загрузки игры, но **создать и сохранить мод в IndexedDB через консоль нельзя напрямую** — функции сохранения (`saveClientModData`, `activateMod`) не открыты в `window`. Доступны только для чтения: `window.inspectInstalledMods()` и `window.getAllRepositories()`.

Для полноценной разработки используйте репозиторий (`mcraft-repo.json`) или родительский фрейм.

---

<a id="инициализация-мода"></a>
## 4. Инициализация мода и точка входа

Когда мод активируется (функция `activateMod` в `clientMods.ts`), происходит следующее:

1. Если у мода есть `stylesGlobal` — создаётся `<style>`-тег с этим CSS и добавляется в `document.head`.
2. Если у мода есть `scriptMainUnstable` — код собирается в `Blob`, загружается как ES-модуль через `import()`, и вызывается его экспорт `default`.
3. Если у мода есть `threeJsBackend` — аналогично загружается как бэкенд рендеринга.
4. Мод помечается как включённый (`mod.enabled = true`) и сохраняется в IndexedDB. Информация о загруженном модуле попадает в `window.loadedMods[mod.name]`.

### Точка входа главного скрипта

Экспорт `default` вашего скрипта должен быть функцией с сигнатурой:

```ts
export default function (mod, { settings }) {
  // mod — клон объекта ClientMod (структура выше, создан через structuredClone)
  // settings — valtio-прокси с настройками мода (реактивные)
}
```

Пример:

```js
export default function myModEntry(mod, { settings }) {
  console.log(`[${mod.name}] v${mod.version} initialized`);
  // здесь можно подписаться на события, добавить UI и т.д.
}
```

> ⚠️ `scriptMainUnstable` помечен как «unstable», потому что выполняется в главном потоке и имеет полный доступ к объектам игры — будьте осторожны и не ломайте существующую логику.

Важно про тайминги: точка входа вызывается при активации мода (в главном меню или при установке), **до** подключения к серверу. В этот момент `window.bot` ещё не существует. Обращаться к `window.bot`, `window.appViewer` и сцене можно только внутри событий `mineflayerBotCreated` / `gameLoaded` или при явном взаимодействии пользователя (клик по кнопке и т.п.).

Деактивация мода (выключение через интерфейс) вызывает `deactivate()` у загруженных модулей (`mainUnstableModule.deactivate()` / `threeJsBackendModule.deactivate()`), если такие методы определены вашим модом. Не забудьте очистить за собой ресурсы (удалить функции из `window.beforeRenderFrame`, снять обработчики событий и т.д.).

---

<a id="глобальные-переменные"></a>
## 5. Глобальные переменные и объекты (`window`)

В `src/globals.js` и `src/globals.d.ts` описаны глобальные переменные, доступные из любого мода:

| Переменная | Тип | Описание |
|------------|-----|----------|
| `window.bot` | `mineflayer.Bot` | Основной бот/игрок. Создаётся после подключения к серверу. |
| `window.THREE` | `three` | Библиотека three.js (рендеринг). |
| `window.appViewer` | `AppViewer` (minecraft-renderer) | Рендер-движок мира. |
| `window.viewer` | `AppViewer` | Устаревший синоним `appViewer`. |
| `window.worldView` | — | Представление мира. |
| `window.localServer` | `flying-squid.FullServer` | Встроенный локальный сервер (для singleplayer). |
| `window.loadedData` | `minecraft-data` | Загруженные данные версии Minecraft (блоки, предметы, звуки). |
| `window.mcData` | `Record<string, any>` | Все данные Minecraft. |
| `window.customEvents` | `EventEmitter` | Шина событий игры (см. раздел 7). |
| `window.translate` | `(key) => string` | Локализация/перевод строк интерфейса. |
| `window.translateText` | `(text) => string` | Перевод текста (API layer). |
| `window.beforeRenderFrame` | `Array<() => void>` | Массив функций, вызываемых перед каждым кадром рендеринга. |
| `window.loadedMods` | `Record<string, any>` | Реестр активированных модов. |
| `window.mcraft` | объект | Публичное API мода (см. раздел 6). |
| `window.showNotification` | `(msg, sub, isError, icon, action, autoHide, id) => void` | Показать уведомление. |
| `window.showModal` | `({ reactType }) => void` | Показать модальное окно. |
| `window.miscUiState` | valtio proxy | Общее состояние UI (игра загружена, показан UI и т.д.). |
| `window.gameAdditionalState` | valtio proxy | Доп. состояние: полёт, sneak, sprint, warp и т.д. |
| `window.controMax` | `ControMax` | Управление привязками клавиш. |
| `window.cameraRotationControls` | объект | Управление поворотом камеры клавиатурой. |

> `window.hideModal` и `window.hideAllModals` **не привязаны к `window`** (доступны только как экспорты модуля `src/globalState.ts`). Из мода можно использовать `window.showModal`, а для закрытия модальных окон — полагаться на встроенные механизмы игры или импортировать функции из исходников (что невозможно из `scriptMainUnstable` без сборщика).

Пример использования (в консоли браузера, когда игра уже загружена):

```js
console.log('Игрок:', window.bot.player?.username);
console.log('Версия клиента:', window.mcraft.version, window.mcraft.build);
console.log('Активированные моды:', Object.keys(window.loadedMods || {}));
```

---

<a id="api-window-mcraft"></a>
## 6. API объекта `window.mcraft`

`window.mcraft` — корневое публичное API для модов:

```ts
window.mcraft = {
  version: string;              // RELEASE_TAG клиента
  build: string;                // BUILD_VERSION
  ui: {
    registeredReactWrappers: Record<InjectUiPlace, Record<string, React.FC>>;
    registerReactWrapper(place: InjectUiPlace, id: string, component: React.FC): void;
  },
  React,                          // объект React
  ReactJsxRuntime,                // react/jsx-runtime
  ReactDOM,                     // react-dom
  framerMotion,                   // библиотека анимаций
  fileSize,                     // утилита форматирования размера файла
  classNames,                   // утилита сборки классов CSS
  valtio: { ...valtio, ...valtioUtils }, // реактивное состояние
};
```

Через `window.mcraft.ui.registerReactWrapper` мод может внедрить свой React-компонент в одно из зарезервированных мест интерфейса (см. раздел 11).

> `window.mcraft.React` и `window.mcraft.ReactJsxRuntime` доступны из мода без отдельного импорта. Импортировать `import * as React from 'react'` **нельзя** — в динамическом ES-модуле браузера (Blob URL) нет `node_modules` и сборщика.

---

<a id="события-customevents"></a>
## 7. События (`customEvents`)

`window.customEvents` — это `EventEmitter` (из пакета `events`), на который можно подписываться и который использовать для обмена сообщениями между модами и игрой. В `src/globals.d.ts` объявлены следующие события:

| Событие | Когда возникает | Параметры |
|---------|----------------|-----------|
| `singleplayer` | Запрос на загрузку однопользовательской игры | — |
| `digStart` | Начало разрушения блока | — |
| `gameLoaded` | Игра загружена и игрок заспавнился | — |
| `mineflayerBotCreated` | Бот mineflayer создан | — |
| `search` | Поиск в интерфейсе | `(q: string)` |
| `activateItem` | Активация предмета | `(item, slot: number, offhand: boolean)` |
| `hurtAnimation` | Анимация получения урона | `(yaw?: number)` |
| `customChannelRegister` | Регистрация кастомного канала связи | `(channel: string, parser: any)` |

Также бот mineflayer генерирует свои события (`login`, `spawn`, `chat`, `message`, `physicsTick`, `end` и т.д.) — см. документацию mineflayer.

Пример подписки:

```js
window.customEvents.on('gameLoaded', () => {
  console.log('Игра загружена!');
});

window.customEvents.on('mineflayerBotCreated', () => {
  console.log('Бот создан:', window.bot?.player?.username);
});
```

Испуск своего события:

```js
window.customEvents.emit('myMod:hello', { from: 'myauthor.helloworld' });
```

---

<a id="работа-с-ботом"></a>
## 8. Работа с ботом/игроком (`bot`)

`window.bot` — экземпляр `mineflayer.Bot`. Это главный объект для управления игроком. Ниже — наиболее полезные члены и методы (стандартный API mineflayer, за исключением отмеченного).

### Игрок и сущность

| Свойство / метод | Описание |
|------------------|----------|
| `bot.player` | Информация об игроке: `username`, `uuid`, `ping`, `gameMode` и т.д. |
| `bot.entity` | Сущность игрока в мире (`position`, `velocity`, `flying`, `canFly` и т.д.) |
| `bot.game.gameMode` | Текущий режим игры (`creative`, `survival`, `adventure`, `spectator`) |
| `bot.health`, `bot.food`, `bot.air` | Здоровье, еда, воздух |
| `bot.inventory` | Инвентарь: `slots[]`, `quickBarSlot`, `heldItem` |
| `bot.quickBarSlot` | Текущий слот панели быстрого доступа (0–8) |

### Перемещение и управление

| Метод | Описание |
|-------|----------|
| `bot.setControlState('forward'\|'back'\|'left'\|'right'\|'jump'\|'sneak'\|'sprint', boolean)` | Установить состояние управления. |
| `bot.setQuickBarSlot(n)` | Переключить слот панели быстрого доступа. |
| `bot.chat(message)` | Написать сообщение в чат (если начинается с `/` — команда). |

### Мир и блоки (стандартный API mineflayer)

| Метод | Описание |
|-------|----------|
| `bot.blockAtCursor(distance?)` | Блок под прицелом игрока (используется в `src/controls.ts`). |
| `bot.findBlock(options)` | Найти блок по критериям. |
| `bot.dig(block, callback)` | Начать ломать блок. |
| `bot.placeBlock(block, faceVector, callback)` | Поставить блок. |
| `bot.equip(item, destination, callback)` | Одеть/взять предмет. |

Примеры:

```js
// Сообщение в чат
window.bot.chat('Привет от мода!');
window.bot.chat('/gamemode creative'); // команда

// Переключить полёт (если в креативе)
if (window.bot.entity?.canFly) {
  window.bot.entity.flying = true;
}

// Получить блок под прицелом
const block = window.bot.blockAtCursor(6);
if (block) {
  console.log('Блок под прицелом:', block.name, block.position);
}
```

> ⚠️ Многие внутренние свойства mineflayer (например, `bot._client`) доступны, но могут меняться между версиями. Используйте их осторожно.

---

<a id="работа-с-миром"></a>
## 9. Работа с миром и блоками

### Данные версии Minecraft

`window.loadedData` — проиндексированные данные Minecraft для текущей версии. Содержит блоки, предметы, рецепты, звуки.

```js
console.log(window.loadedData); // все данные
// Например, найти блок по имени:
const blocks = Object.values(window.loadedData.blocks || {});
const stone = blocks.find(b => b.name === 'minecraft:stone');
```

### Рендер мира

`window.appViewer` — экземпляр `AppViewer` из `minecraft-renderer`. Рендер-методы three.js получаются через `getThreeJsRendererMethods()` (из `minecraft-renderer/src/three/threeJsMethods`). Этот импорт доступен внутри мода только если вы подключаете `minecraft-renderer` как зависимость своего мода; из `scriptMainUnstable` без сборщика внутренние импорты недоступны.

```js
const methods = getThreeJsRendererMethods();
methods?.launchFirework({
  position: new THREE.Vector3(x, y, z),
  optionsJson: JSON.stringify({ ... }),
});
```

> В мод для работы с three.js рендерингом может понадобиться компонент `threeJsBackend`.

---

<a id="чат-и-команды"></a>
## 10. Чат и команды

### Отправка сообщения в чат

```js
window.bot.chat('Текст сообщения');      // обычное сообщение
window.bot.chat('/gamemode creative');   // команда
```

### Кастомные каналы связи с сервером

EWebCraft поддерживает кастомные каналы связи (`minecraft-web-client:*`) через `bot._client.registerChannel`. Модуль `src/customClient.js` экспортирует `customCommunication` (`sendData`, `receiverSetup`), но это **внутренний модуль** — из `scriptMainUnstable` его нельзя импортировать напрямую (нет доступа к `node_modules` и внутренним путям без сборщика). Используйте `bot._client.registerChannel` / `bot._client.on` / `bot._client.writeChannel` или `window.serverDataChannel`.

Пример регистрации собственного канала мода:

```js
const CHANNEL = 'minecraft-web-client:my-mod-channel';
bot._client.registerChannel(CHANNEL, [
  'container',
  [{ name: 'payload', type: ['pstring', { countType: 'i16' }] }]
], true);
bot._client.on(CHANNEL, (data) => {
  console.log('Получено из канала:', data.payload);
});
bot._client.writeChannel(CHANNEL, { payload: JSON.stringify({ hello: true }) });
```

Структура пакета канала описывается массивом полей, например:

```js
bot._client.registerChannel('minecraft-web-client:my-channel', [
  'container',
  [
    { name: 'text', type: ['pstring', { countType: 'i16' }] },
    { name: 'value', type: 'i32' },
  ]
], true);
```

---

<a id="интерфейс-ui"></a>
## 11. Интерфейс (UI) и внедрение React-компонентов

EWebCraft построен на React + valtio. Мод может внедрить свой React-компонент в одно из зарезервированных мест интерфейса через `window.mcraft.ui.registerReactWrapper(place, id, component)`.

### Доступные места внедрения (`InjectUiPlace`)

```
root, button, mainMenu, mainMenuProvider, chat, chatProvider,
addServerOrConnect, armorBar, bossBarOverlay, createWorld, singleplayer,
deathScreen, debugOverlay, fullmap, input, notification,
settingsScreen, title, slider, serversList, scoreboard, select,
screen, screenDirtBg, appStatus, appStatusProvider, diveTransition
```

Каждый компонент-обёртка получает `props` оригинального компонента плюс `children` (оригинальный компонент), поэтому мод может либо обернуть существующий UI, либо дополнить его. Несколько компонентов в одном месте вкладываются друг в друга (первый зарегистрированный оборачивает последний, который оборачивает оригинал).

> Компоненты обёрнуты в `ErrorBoundary`, поэтому падение компонента мода не уронит всю игру — появится уведомление об ошибке.

### Пример: добавление своей кнопки в UI

```js
export default function (mod, { settings }) {
  const { React } = window.mcraft;

  function MyButton({ children }) {
    const handleClick = () => {
      window.showNotification(
        'Кнопка мода нажата',
        'Мод: ' + (window.mcraft?.version ?? '?'),
        false,
        ''
      );
      // Пишем в чат — бот может ещё не существовать в момент клика,
      // поэтому проверяем его наличие прямо в обработчике
      if (window.bot) window.bot.chat('/say Привет от кнопки мода!');
    };

    return React.createElement('button', {
      onClick: handleClick,
      style: {
        marginLeft: '8px',
        padding: '4px 10px',
        cursor: 'pointer',
        background: '#4caf50',
        color: '#fff',
        border: 'none',
        borderRadius: '4px',
      },
    }, 'Моя кнопка');
  }

  window.mcraft.ui.registerReactWrapper('button', 'my-mod-button', MyButton);
  console.log(`[${mod.name}] кнопка зарегистрирована в UI`);
}
```

Компонент оборачивает оригинальный элемент места `'button'`. Можно зарегистрировать несколько компонентов в одном месте — они будут вложены друг в друга.

### Модальные окна

```ts
window.showModal({ reactType: 'chat' });        // открыть чат
window.showModal({ reactType: 'pause-screen' }); // пауза
```

Доступные `reactType` включают: `chat`, `pause-screen`, `full-map`, `console`, `renderer-debug`, `chunks-debug` и др. (зависят от версии клиента). Функции `hideModal` / `hideAllModals` не привязаны к `window` (см. раздел 5).

---

<a id="модальные-окна-и-уведомления"></a>
## 12. Модальные окна и уведомления

### Уведомление

Глобальная функция `window.showNotification` (также импортируемая из `src/react/NotificationProvider`):

```ts
function showNotification(
  message: string,
  subMessage = '',
  isError = false,
  icon = '',
  action = undefined,
  autoHide = true,
  id = ''
): void
```

Пример:

```js
window.showNotification('Мод активирован', 'Привет от myauthor.helloworld', false, '', undefined, true, 'my-mod-notify');
```

Уведомление автоматически скроется через 7 секунд (если `autoHide`).

---

<a id="рендер-и-кадр"></a>
## 13. Рендер и кадр (`beforeRenderFrame`, `THREE`)

### beforeRenderFrame

`window.beforeRenderFrame` — массив функций, которые вызываются перед рендером каждого кадра. Мод может добавить свою функцию для анимации, наложения эффектов или периодической проверки состояния:

```js
window.beforeRenderFrame.push(() => {
  // вызывается каждый кадр
  // например, обновить кастомный UI или проверить позицию игрока
});
```

Не забывайте удалять функцию из массива при деактивации мода, чтобы избежать утечек:

```js
const fn = () => { ... };
window.beforeRenderFrame.push(fn);
// при деактивации:
const idx = window.beforeRenderFrame.indexOf(fn);
if (idx >= 0) window.beforeRenderFrame.splice(idx, 1);
```

### three.js

`window.THREE` — экземпляр библиотеки three.js. Доступен для создания сцен, объектов, материалов.

Пример запуска фейерверка (из `src/customChannels.ts`):

```js
const methods = getThreeJsRendererMethods();
methods?.launchFirework({
  position: new THREE.Vector3(x, y, z),
  optionsJson: JSON.stringify({ ... }),
});
```

> `getThreeJsRendererMethods` импортируется из `minecraft-renderer/src/three/threeJsMethods`. Из `scriptMainUnstable` без сборщика внутренние импорты недоступны — используйте этот код внутри компонента `threeJsBackend` или подключите `minecraft-renderer` как зависимость своего мода.

---

<a id="обмен-данными-с-сервером"></a>
## 14. Обмен данными с сервером (каналы)

EWebCraft использует систему кастомных каналов (`minecraft-web-client:*`) для общения клиента с сервером. Мод может зарегистрировать свой канал через `bot._client.registerChannel(channelName, packetStructure, true)` и слушать `bot._client.on(channelName, handler)`.

Структура пакета канала описывается массивом полей, например:

```js
bot._client.registerChannel('minecraft-web-client:my-channel', [
  'container',
  [
    { name: 'text', type: ['pstring', { countType: 'i16' }] },
    { name: 'value', type: 'i32' },
  ]
], true);
```

Отправка данных на сервер:

```js
bot._client.writeChannel('minecraft-web-client:my-channel', { text: 'привет', value: 42 });
```

Получение:

```js
bot._client.on('minecraft-web-client:my-channel', (data) => {
  console.log('От сервера:', data.text, data.value);
});
```

Также доступен механизм `customCommunication.sendData` / `customCommunication.receiverSetup` через `window.serverDataChannel` (для WebSocket-соединений). Это внутренний модуль `src/customClient.js`, не доступный для прямого импорта из `scriptMainUnstable`.

---

<a id="настройки-мода"></a>
## 15. Настройки мода

Настройки объявляются в поле `settings` определения мода. При активации создаётся reakтивный valtio-прокси, который передаётся в точку входа как второй аргумент `{ settings }`. Изменения настроек автоматически сохраняются в `localStorage` под ключом `mod-${имямода}-${ключ}`.

Пример объявления в репозитории:

```json
{
  "name": "myauthor.settingsmod",
  "scriptMainUnstable": true,
  "settings": {
    "greetMessage": {
      "type": "input",
      "label": "Сообщение приветствия",
      "inputType": "text",
      "default": "Привет от мода!"
    },
    "enabled": {
      "type": "toggle",
      "label": "Включить приветствие",
      "default": true
    },
    "repeatCount": {
      "type": "slider",
      "label": "Количество повторов",
      "values": ["1", "2", "3", "5"],
      "default": "1"
    }
  }
}
```

Использование в скрипте мода:

```js
export default function (mod, { settings }) {
  console.log('Настройки:', settings);
  // settings — это уже valtio-прокси (не settings.reactive).
  // Изменения настроек сохраняются в localStorage автоматически.
  // settings.enabled = false; // отключить подсчёт
}
```

---

<a id="примеры-модов"></a>
## 16. Примеры модов

Ниже 5 полностью рабочих примеров. Каждый пример предполагается как содержимое поля `scriptMainUnstable` (главный скрипт мода).

> ⚠️ Перед использованием любых модификаций мира (ломка/постановка блоков) убедитесь, что у вас есть права на сервере (в singleplayer/creative они есть по умолчанию).
> ⚠️ Точка входа мода вызывается в главном меню, до подключения к серверу. Не обращайтесь к `window.bot` напрямую в теле точки входа — подписывайтесь на `mineflayerBotCreated` / `gameLoaded`.

### Пример 1. Приветствие в чат при входе на сервер

```js
export default function (mod, { settings }) {
  const log = (msg) => console.log(`[${mod.name}] ${msg}`);
  log('мод загружен');

  // Подписываемся на загрузку игры — бот к этому моменту уже существует
  window.customEvents.on('gameLoaded', () => {
    if (!window.bot) {
      log('бот ещё не готов');
      return;
    }
    const msg = settings?.greetMessage || 'Привет от мода!';
    window.bot.chat(msg);
    log('отправили в чат: ' + msg);
  });

  // Также можно отреагировать на создание бота
  window.customEvents.on('mineflayerBotCreated', () => {
    log('бот создан: ' + (window.bot?.player?.username ?? 'неизвестно'));
  });
}
```

**Что делает:** после загрузки игры отправляет в игровой чат сообщение из настроек мода (или дефолтное).

---

### Пример 2. Кнопка в интерфейсе с уведомлением

```js
export default function (mod, { settings }) {
  const { React } = window.mcraft;

  function MyButton({ children }) {
    const handleClick = () => {
      window.showNotification(
        'Кнопка мода нажата',
        'Мод: ' + (window.mcraft?.version ?? '?'),
        false,
        ''
      );
      // Пишем в чат — бот может ещё не существовать в момент клика,
      // поэтому проверяем его наличие прямо в обработчике
      if (window.bot) window.bot.chat('/say Привет от кнопки мода!');
    };

    return React.createElement('button', {
      onClick: handleClick,
      style: {
        marginLeft: '8px',
        padding: '4px 10px',
        cursor: 'pointer',
        background: '#4caf50',
        color: '#fff',
        border: 'none',
        borderRadius: '4px',
      },
    }, 'Моя кнопка');
  }

  window.mcraft.ui.registerReactWrapper('button', 'my-mod-button', MyButton);
  console.log(`[${mod.name}] кнопка зарегистрирована в UI`);
}
```

**Что делает:** добавляет зелёную кнопку «Моя кнопка» в интерфейс (в место `'button'`). При нажатии показывает уведомление и пишет в чат.

> JSX без компиляции не работает в динамическом ES-модуле браузера. Используйте `window.mcraft.React.createElement` вместо JSX, как показано выше.

---

### Пример 3. Реакция на действие игрока (разрушение блока)

```js
export default function (mod, { settings }) {
  // Событие customEvents: начало разрушения блока
  window.customEvents.on('digStart', () => {
    const bot = window.bot;
    if (!bot) return;
    const block = bot.blockAtCursor(6);
    if (block) {
      console.log(`[${mod.name}] игрок ломает блок:`, block.name, block.position);
      window.showNotification(
        'Блок разрушен',
        block.name + ' на ' + JSON.stringify(block.position),
        false,
        ''
      );
    }
  });

  // Событие mineflayer — подписываемся только после создания бота,
  // иначе в точке входа бота ещё не существует
  window.customEvents.on('mineflayerBotCreated', () => {
    const bot = window.bot;
    if (!bot) return;
    bot.on('diggingStarted', (block) => {
      console.log(`[${mod.name}] mineflayer: копаем ${block.name}`);
    });
  });
}
```

**Что делает:** при начале разрушения блока выводит в консоль и показывает уведомление с именем и позицией блока.

---

### Пример 4. Взаимодействие с миром (поставить блок под прицелом)

```js
export default function (mod, { settings }) {
  function placeDirtUnderCursor() {
    const bot = window.bot;
    if (!bot) {
      window.showNotification('Ошибка', 'Бот не готов', true);
      return;
    }
    const block = bot.blockAtCursor(8);
    if (!block) {
      window.showNotification('Ошибка', 'Цель не найдена (смотрите на блок)', true);
      return;
    }
    // bot.placeBlock — стандартный метод mineflayer:
    // bot.placeBlock(block, faceVector, callback)
    bot.placeBlock(block, { x: 0, y: 1, z: 0 }, (err) => {
      if (err) {
        window.showNotification('Ошибка', 'Не удалось поставить блок: ' + err.message, true);
        return;
      }
      window.showNotification('Успех', 'Блок грязи поставлен', false);
    });
  }

  // Сделаем функцию доступной глобально для вызова из консоли
  window.placeDirtUnderCursor = placeDirtUnderCursor;
  console.log(`[${mod.name}] готово. Вызывайте window.placeDirtUnderCursor() в консоли`);
}
```

**Что делает:** после загрузки делает доступной функцию `window.placeDirtUnderCursor()`, которая ставит блок грязи под прицелом игрока (в creative-режиме). Вызывайте из консоли браузера.

> `require('prismarine-item')` не работает в динамическом ES-модуле браузера. Для `bot.placeBlock` предмет не требуется — достаточно объекта блока.

---

### Пример 5. Мод с настройками и реактивным счетчиком сообщений

```js
export default function (mod, { settings }) {
  let counter = 0;

  window.customEvents.on('mineflayerBotCreated', () => {
    const bot = window.bot;
    if (!bot) return;

    bot.on('chat', (username, message) => {
      if (!settings?.enabled) return;
      counter++;
      const limit = settings?.maxMessages || 5;
      if (counter % limit === 0) {
        window.showNotification(
          'Чат-активность',
          `${username}: ${message} (${counter} сообщений)`,
          false,
          ''
        );
      }
    });
  });

  // settings — это уже valtio-прокси (не settings.reactive).
  // Изменения настроек сохраняются в localStorage автоматически.
  // settings.enabled = false; // отключить подсчёт

  console.log(`[${mod.name}] счетчик чата запущен, лимит: ${settings?.maxMessages ?? 'default'}`);
}
```

**Что делает:** считает сообщения в чате и каждые N сообщений (по настройке) показывает уведомление. Настройки мода (`enabled`, `maxMessages`) можно объявить в `settings` определения мода.

---

<a id="отладка"></a>
## 17. Отладка и советы

### Полезные глобальные отладочные объекты

| Объект | Для чего |
|--------|----------|
| `window.bot` | Состояние игрока, инвентарь, позиция, методы мира. |
| `window.customEvents` | Подписка на события игры и своих модов. |
| `window.loadedMods` | Посмотреть, какие моды активированы: `console.log(window.loadedMods)`. |
| `window.mcraft.version`, `window.mcraft.build` | Версия клиента. |
| `window.controMax` | Привязки клавиш и команды управления. |
| `window.cameraRotationControls` | Управление камерой. |
| `window.miscUiState` | Общее состояние UI (`gameLoaded`, `showUI` и т.д.). |
| `window.gameAdditionalState` | Полёт, sneak, sprint, warp и т.д. |

### Советы по разработке модов

1. **Всегда проверяйте наличие `window.bot`** перед использованием — бот создаётся после подключения к серверу, а не при загрузке страницы.
2. **Подписывайтесь на `gameLoaded`** или `mineflayerBotCreated` вместо того, чтобы сразу использовать `bot` в точке входа мода (точка входа вызывается в главном меню).
3. **Очищайте `beforeRenderFrame`** при деактивации мода, чтобы не было утечек памяти и лишних вызовов каждый кадр.
4. **Обертывайте risky-код в `try/catch`** — ошибка в скрипте мода не уронит игру (загрузка ловится `clientMods.ts`), но логика мода может перестать работать.
5. **Используйте `window.showNotification`** для обратной связи с пользователем вместо `console.log`, который не всегда виден.
6. **Настройки мода хранятся в `localStorage`** под ключами `mod-${имямода}-${ключ}`. Вы можете посмотреть их в DevTools → Application → Local Storage.
7. **Репозиторий модов** должен отдавать `mcraft-repo.json` с правильными путями к файлам. Для разработки удобно использовать GitHub Pages или любой статический хостинг.
8. **Поле `scriptMainUnstable`** даёт полный доступ к объектам игры — не передавайте его сторонним модам без проверки кода.
9. **Мод клонируется через `structuredClone`** перед передачей в точку входа — изменения в объекте `mod` внутри точки входа не сохранятся автоматически.
10. **`require` и импорты из `node_modules` / внутренних путей** не работают в `scriptMainUnstable` (динамический ES-модуль через Blob URL). Используйте только глобальные объекты `window` и стандартные возможности браузера.

### Пример проверки загруженности мода

```js
// В консоли браузера:
console.log('Активированные моды:', Object.keys(window.loadedMods || {}));
```

---

## Итог

Система модов EWebCraft позволяет:
- запускать свой JS-код в главном потоке (`scriptMainUnstable`) и в потоке рендеринга (`threeJsBackend`);
- добавлять глобальные CSS-стили (`stylesGlobal`);
- устанавливать серверные плагины (`serverPlugin`);
- внедрять React-компоненты в интерфейс (`window.mcraft.ui.registerReactWrapper`);
- подписываться на события игры через `window.customEvents`;
- управлять игроком и миром через `window.bot` (mineflayer);
- обмениваться данными с сервером через кастомные каналы `minecraft-web-client:*`;
- настраивать мод через reakтивные настройки (`settings`), сохраняемые в `localStorage`.

Создавайте первый мод, скопировав Пример 1 в консоль браузера (после загрузки игры) или оформив его как репозиторий с `mcraft-repo.json`. Удачи в моддинге!
