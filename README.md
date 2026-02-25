# Flow Planner

Desktop-приложение Planner / Task Manager / Schedule Tracker на Electron.

## Запуск

```bash
npm install
npm start
```

## Что реализовано

- Регистрация/авторизация (локально).
- Тёмная и светлая темы, мобильный режим.
- Sidebar: Calendar, Today, All Tasks, Weekly Schedule, Settings.
- Calendar: месяц/год, стрелки, выбор года в popup, переход на день.
- Today: дата с перелистыванием по дням, Daily Affirmation (одна запись), блоки Schedule/Tasks/Notes с add/edit/delete.
- All Tasks: активные и выполненные задачи с датами.
- Weekly Schedule: таблица пн-сб (1-4 пары), Numerator/Denominator, Sunday как выходной.
- Интеграция универ-расписания из Weekly Schedule на страницу Today.

## Desktop

Для клика по иконке можно собрать инсталлятор через `electron-builder` (добавляется следующим шагом).
