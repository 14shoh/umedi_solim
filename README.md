# Клиника — система очередей, биллинга и комиссий врачей

Реализация ТЗ из `master prompt.md`: живая очередь пациентов в реальном времени, регистрация с антидублированием и автоскидкой постоянным пациентам, приём платежей с расчётом комиссий врачей (валовая/чистая ставка, фикс./процент), учёт расходов, отчётность, ролевой доступ (главный админ / админ-ресепшн / врач) через JWT, отдельный экран очереди для зала ожидания.

## Стек

- **Backend:** NestJS + TypeScript, TypeORM, MySQL, Passport-JWT, Socket.IO, class-validator, bcrypt, `@nestjs/throttler`, helmet.
- **Frontend:** React + Vite + TypeScript, Ant Design, `@ant-design/plots`, React Router, socket.io-client, axios.

## Быстрый старт (Windows / PowerShell)

### 1. Поднять MySQL

```powershell
docker compose up -d mysql adminer
```

MySQL будет доступен на `localhost:3306` (база `umedi_solim`, пользователь `umedi`/`umedi_pass`, root/`root`). Adminer (веб-просмотр БД) — http://localhost:8080.

### 2. Backend

```powershell
cd backend
copy .env.example .env
npm install
npm run seed    # создаёт супер-админа, каталог услуг, врача "Зухро"
npm run start:dev
```

API поднимется на `http://localhost:3001/api`. WebSocket (Socket.IO) — на том же порту, namespace `/queue`.

Данные для входа после seed:
- **email:** `admin@clinic.local`
- **password:** `Admin123!`

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

SPA поднимется на `http://localhost:5173`.

- Панель администратора: `http://localhost:5173/admin`
- Панель врача: `http://localhost:5173/doctor` (войти под учёткой врача)
- Экран очереди (для TV/проектора в зале): `http://localhost:5173/display`

## Экран очереди и голос

- На экране по два пациента в строке (до 6 на странице, дальше страницы листаются сами). Вызванный пациент показывается на весь экран, и его имя зачитывается по-таджикски дважды.
- Голос работает на сервере без интернета (модель `facebook/mms-tts-tgk`), имена пациентов никуда не отправляются. Модель (114 МБ) скачивается один раз: `cd backend && npm run tts:download`.
- **Лицензия модели — CC BY-NC 4.0 (некоммерческая).**
- На телевизоре откройте `/display` и один раз нажмите ОК на пульте или кликните мышью: браузеры не включают звук без действия пользователя. Для Chrome в режиме киоска: `chrome --kiosk --autoplay-policy=no-user-gesture-required http://<сервер>/display`.
- Темп речи — `TTS_LENGTH_SCALE` в `backend/.env` (больше = медленнее). Если имя, записанное по-русски, читается неверно, добавьте его основу в `RUSSIFIED_STEMS` (`backend/src/tts/tajik-text.ts`).

## Тесты

```powershell
cd backend
npm run test
```

Покрывает `CommissionService` (gross/net/fixed расчёты долей врача).
