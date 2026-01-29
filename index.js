const mineflayer = require('mineflayer');
const { pathfinder, Movements, goals } = require('mineflayer-pathfinder');
const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

app.use(express.json());

let bots = {};
const owner = "DampJaguar2389"; 

// دالة تشغيل البوت بمواصفاته الكاملة
function startBot(config) {
    const { id, host, port, username, version } = config;

    if (bots[id]) { bots[id].quit(); }

    const bot = mineflayer.createBot({
        host,
        port: parseInt(port),
        username,
        version: version || false,
        hideErrors: true
    });

    bot.loadPlugin(pathfinder);

    bot.on('spawn', () => {
        io.emit('status', { id, msg: 'متصل ✅', color: 'green' });
    });

    // تحديث الصحة والأكل والشنطة لحظياً
    const updateStats = () => {
        io.emit('stats', {
            id,
            health: Math.round(bot.health),
            food: Math.round(bot.food),
            inventory: bot.inventory.items().map(i => `${i.count}x ${i.name}`).join(', ') || 'فارغة'
        });
    };

    bot.on('health', updateStats);
    bot.on('playerCollect', updateStats);

    // حماية من الطرد Anti-AFK كل 20 ثانية
    setInterval(() => {
        if (bot.entity) {
            bot.setControlState('jump', true);
            setTimeout(() => bot.setControlState('jump', false), 500);
        }
    }, 20000);

    // نظام الأوامر (فردي وجماعي)
    bot.on('chat', (username, message) => {
        if (username !== owner) return;

        const parts = message.toLowerCase().split(' ');
        const target = parts[0]; 
        const cmd = parts.slice(1).join(' ');

        if (target === 'all' || target === bot.username.toLowerCase()) {
            
            // رقصة الـ 10 ثواني
            if (cmd === 'dance') {
                let start = Date.now();
                const dance = setInterval(() => {
                    bot.setControlState('jump', true);
                    bot.look(bot.entity.yaw + 0.5, bot.entity.pitch);
                    if (Date.now() - start > 10000) {
                        clearInterval(dance);
                        bot.setControlState('jump', false);
                    }
                }, 100);
            }

            // حركة الإحداثيات bot_name come to x.y.z
            if (cmd.startsWith('come to ')) {
                const coords = cmd.replace('come to ', '').split('.');
                if (coords.length === 3) {
                    const [x, y, z] = coords.map(Number);
                    const defaultMove = new Movements(bot);
                    bot.pathfinder.setMovements(defaultMove);
                    bot.pathfinder.setGoal(new goals.GoalBlock(x, y, z));
                }
            }

            if (cmd === 'stay') bot.pathfinder.setGoal(null);
            
            if (cmd === 'come') {
                const player = bot.players[owner]?.entity;
                if (player) {
                    const defaultMove = new Movements(bot);
                    bot.pathfinder.setMovements(defaultMove);
                    bot.pathfinder.setGoal(new goals.GoalFollow(player, 1));
                }
            }
        }
    });

    bot.on('error', () => io.emit('status', { id, msg: 'خطأ ❌', color: 'red' }));
    bot.on('end', () => io.emit('status', { id, msg: 'مفصول ⚪', color: 'gray' }));

    bots[id] = bot;
}

// التحكم عبر الموقع
io.on('connection', (socket) => {
    socket.on('start-bot', (data) => startBot(data));
    socket.on('stop-bot', (id) => {
        if (bots[id]) bots[id].quit();
    });
});

// السطر السحري اللي اتغير عشان يشتغل من غير فولدر public
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// تشغيل السيرفر على بورت Render
const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
