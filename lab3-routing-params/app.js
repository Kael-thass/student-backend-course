const express = require('express');
const app = express();
const port = 3000;

app.use(express.json());

// лог запросов
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// ============== ДАННЫЕ ==============
let cities = [
    { id: 1, name: 'Москва', population: 13000000, country: 'Россия', area: 2561 },
    { id: 2, name: 'Санкт-Петербург', population: 5600000, country: 'Россия', area: 1439 },
    { id: 3, name: 'Новосибирск', population: 1600000, country: 'Россия', area: 505 },
    { id: 4, name: 'Екатеринбург', population: 1500000, country: 'Россия', area: 1112 },
    { id: 5, name: 'Казань', population: 1250000, country: 'Россия', area: 425 },
    { id: 6, name: 'Берлин', population: 3700000, country: 'Германия', area: 891 },
    { id: 7, name: 'Мюнхен', population: 1500000, country: 'Германия', area: 310 }
];

let districts = {
    1: [{id: 1, name: 'Центральный'}, {id: 2, name: 'Северный'}],
    2: [{id: 1, name: 'Адмиралтейский'}, {id: 2, name: 'Петроградский'}],
    3: [{id: 1, name: 'Центральный'}],
    4: [{id: 1, name: 'Верх-Исетский'}, {id: 2, name: 'Железнодорожный'}],
    5: [{id: 1, name: 'Вахитовский'}],
    6: [{id: 1, name: 'Митте'}],
    7: [{id: 1, name: 'Швабинг'}]
};

// ============== БАЗОВЫЙ УРОВЕНЬ ==============

// GET /cities/:id/districts - районы города (вложенный ресурс)
app.get('/cities/:id/districts', (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
        return res.status(400).json({ error: 'ID должен быть числом' });
    }
    const city = cities.find(c => c.id === id);
    if (!city) {
        return res.status(404).json({ error: 'Город не найден' });
    }
    const list = districts[id] || [];
    res.json({ city: city.name, count: list.length, districts: list });
});

// GET /cities/:id - один город
app.get('/cities/:id', (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
        return res.status(400).json({ error: 'ID должен быть числом' });
    }
    const city = cities.find(c => c.id === id);
    if (!city) {
        return res.status(404).json({ error: 'Город не найден' });
    }
    res.json(city);
});

// GET /countries/:country/cities - города страны (категория)
app.get('/countries/:country/cities', (req, res) => {
    const country = req.params.country;
    const filtered = cities.filter(
        c => c.country.toLowerCase() === country.toLowerCase()
    );
    res.json({ country, count: filtered.length, cities: filtered });
});
// ============== СРЕДНИЙ УРОВЕНЬ ==============

app.get('/cities', (req, res) => {
    let result = [...cities];

    // поиск по названию
    const search = req.query.search;
    if (search) {
        result = result.filter(c =>
            c.name.toLowerCase().includes(search.toLowerCase())
        );
    }

    // фильтрация ?filter=field:value
    const filter = req.query.filter;
    const allowedFilterFields = ['country', 'population'];

    if (filter) {
        const parts = filter.split(':');
        if (parts.length !== 2) {
            return res.status(400).json({
                error: 'Параметр filter должен быть в формате field:value'
            });
        }
        const [field, value] = parts;
        if (!allowedFilterFields.includes(field)) {
            return res.status(400).json({
                error: `Поле фильтрации должно быть одним из: ${allowedFilterFields.join(', ')}`
            });
        }
        if (field === 'country') {
            result = result.filter(c =>
                c.country.toLowerCase() === value.toLowerCase()
            );
        } else if (field === 'population') {
            const num = parseInt(value);
            if (isNaN(num)) {
                return res.status(400).json({
                    error: 'Значение population должно быть числом'
                });
            }
            result = result.filter(c => c.population === num);
        }
    }

    // сортировка
    const sort = req.query.sort;
    const order = req.query.order || 'asc';
    const allowedSortFields = ['id', 'name', 'population', 'area'];

    if (sort) {
        if (!allowedSortFields.includes(sort)) {
            return res.status(400).json({
                error: `Поле сортировки должно быть одним из: ${allowedSortFields.join(', ')}`
            });
        }
        if (!['asc', 'desc'].includes(order)) {
            return res.status(400).json({ error: 'Параметр order должен быть asc или desc' });
        }
        result.sort((a, b) => {
            if (order === 'desc') return a[sort] < b[sort] ? 1 : -1;
            return a[sort] > b[sort] ? 1 : -1;
        });
    }

    // пагинация
    let page = 1;
    if (req.query.page !== undefined) {
        page = parseInt(req.query.page);
        if (isNaN(page)) {
            return res.status(400).json({ error: 'page должен быть числом' });
        }
    }
    let limit = 10;
    if (req.query.limit !== undefined) {
        limit = parseInt(req.query.limit);
        if (isNaN(limit)) {
            return res.status(400).json({ error: 'limit должен быть числом' });
        }
    }
    if (page < 1) {
        return res.status(400).json({ error: 'page должен быть >= 1' });
    }
    if (limit < 1 || limit > 100) {
        return res.status(400).json({ error: 'limit должен быть от 1 до 100' });
    }

    const start = (page - 1) * limit;
    const paginated = result.slice(start, start + limit);

    res.json({
        count: result.length,
        page,
        limit,
        totalPages: Math.ceil(result.length / limit),
        items: paginated
    });
});
// ============== 404 ==============
app.use((req, res) => {
    res.status(404).json({ error: 'Маршрут не найден' });
});

app.listen(port, () => {
    console.log(`Сервер запущен на http://localhost:${port}`);
});