import React from 'react'
import './global.css'
// Aceternity UI components disabled for web compatibility
// import { Particles } from './components/ui/particles';
// import { Meteors } from './components/ui/meteors';
// import { AnimatedGradientText } from './components/ui/animated-gradient-text';
// import { SparklesText } from './components/ui/sparkles-text';
// import { BackgroundBoxes } from './components/ui/background-boxes';

// Import images for Expo Web compatibility
import heroCoder from './assets/images/hero-coder.jpg'
import img01 from './assets/images/01.jpeg'
import img05 from './assets/images/05.jpeg'
import img06 from './assets/images/06.jpeg'
import img07 from './assets/images/07.jpeg'
import img08 from './assets/images/08.jpeg'
import img09 from './assets/images/09.jpeg'

export default function App() {
  return (
    <main className="min-h-screen bg-[#0c0a09] relative">
      {/* Global Particles Effect */}
      {/* <Particles
        className="fixed inset-0 z-0 opacity-30"
        quantity={100}
        color="var(--brand-color)"
        size={1.2}
      /> */}

      {/* Hero Section */}
      <section className="relative overflow-hidden min-h-[90vh] flex items-center bg-gradient-to-br from-[#0c0a09] via-[#1a1816] to-[#0c0a09]">
        {/* Hero Background Image */}
        <img
          src={heroCoder}
          alt="Hero background"
          className="absolute inset-0 w-full h-full object-cover opacity-100"
        />

        {/* Background Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0c0a09]/60 via-[#0c0a09]/50 to-[#0c0a09]/80" />

        {/* Enhanced Particles */}
        {/* <Particles
          className="absolute inset-0 z-0 opacity-40"
          quantity={150}
          color="var(--brand-color)"
          size={1.5}
        /> */}

        {/* Meteors */}
        {/* <Meteors number={30} /> */}

        <div className="container mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-12 md:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            {/* Left Column - Content */}
            <div className="relative z-10 text-center lg:text-left px-4 sm:px-0">
              {/* Badge */}
              <div className="mb-4 flex justify-center lg:justify-start">
                <div className="inline-flex items-center px-5 py-2.5 rounded-full bg-white/5 border border-white/10 hover:scale-105 transition-transform">
                  <span className="text-sm font-bold text-gray-300">
                    🏦 ПЕРВЫЙ ФОНД В СНГ
                  </span>
                </div>
              </div>

              {/* Main Title */}
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 text-white">
                DAO VIBEE
              </h1>

              {/* Highlight Box */}
              <div className="inline-block mb-6">
                <div className="bg-gradient-to-r from-[#f6ff00] to-[#ffea00] px-8 py-4 rounded-xl">
                  <h2 className="text-2xl md:text-3xl font-extrabold text-black">
                    Децентрализованный Фонд AI-Агентов
                  </h2>
                </div>
              </div>

              {/* Tagline */}
              <p className="text-xl text-gray-300 mb-6 max-w-xl mx-auto lg:mx-0">
                Единственный фонд, который инвестирует ТОЛЬКО в AI-агенты
              </p>

              {/* Trust Indicators */}
              <div className="flex flex-wrap justify-center lg:justify-start gap-3 mb-8">
                <div className="px-4 py-2 bg-white/5 backdrop-blur-none rounded-lg border border-white/20">
                  <div className="text-white font-bold text-sm">
                    ✅ 200+ портфельных компаний
                  </div>
                </div>
                <div className="px-4 py-2 bg-white/5 backdrop-blur-none rounded-lg border border-white/20">
                  <div className="text-white font-bold text-sm">
                    ⭐ $120K MRR
                  </div>
                </div>
                <div className="px-4 py-2 bg-white/5 backdrop-blur-none rounded-lg border border-white/20">
                  <div className="text-white font-bold text-sm">
                    💼 45% Target IRR
                  </div>
                </div>
              </div>

              {/* CTA Button */}
              <button className="inline-flex items-center justify-center px-8 py-4 text-lg font-bold border-2 border-[#f6ff00] text-[#f6ff00] rounded-xl hover:bg-[#f6ff00] hover:text-black transition-all hover:scale-105">
                📚 Инвестировать в фонд
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Hook Section */}
      <section className="py-20 bg-[#0c0a09]">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-5xl font-extrabold text-[#f6ff00] mb-4">
            Что если...
          </h2>
          <p className="text-3xl text-white mb-12 max-w-4xl mx-auto">
            80% офисных работников будут заменены AI-агентами к 2027 году?
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <div className="p-8 bg-[#141210] rounded-2xl border border-[#3b2a13]">
              <div className="text-5xl font-extrabold text-[#f6ff00] mb-2">
                $450B
              </div>
              <div className="text-gray-400">Рынок AI-агентов к 2030</div>
            </div>
            <div className="p-8 bg-[#141210] rounded-2xl border border-[#3b2a13]">
              <div className="text-5xl font-extrabold text-[#f6ff00] mb-2">
                300%
              </div>
              <div className="text-gray-400">ROI для ранних инвесторов</div>
            </div>
          </div>

          <p className="mt-8 text-xl text-gray-300">
            Мы инвестируем в компании, которые делают это реальностью
          </p>
        </div>
      </section>

      {/* Agents Portfolio Section */}
      <section className="relative py-20 bg-[#0c0a09]">
        <div className="absolute inset-0 w-full h-full bg-[#0c0a09] z-20 [mask-image:radial-gradient(transparent,white)] pointer-events-none" />
        {/* <BackgroundBoxes className="opacity-30" /> */}

        <div className="container mx-auto px-4 relative z-30">
          <div className="text-center mb-16">
            <span className="text-sm font-bold text-[#f6ff00] px-4 py-2 bg-[#f6ff00]/10 rounded-full border border-[#f6ff00]/30">
              🤖 ПОРТФЕЛЬ АГЕНТОВ
            </span>
            <h2 className="text-4xl md:text-5xl font-bold text-white mt-4 mb-4">
              Рой из{' '}
              <span className="bg-gradient-to-r from-[#f6ff00] to-[#ffea00] bg-clip-text text-transparent">
                6 специализированных
              </span>{' '}
              AI-агентов
            </h2>
            <p className="text-gray-400 text-xl max-w-2xl mx-auto">
              Каждый агент решает конкретную бизнес-задачу и приносит реальный
              доход
            </p>
          </div>

          {/* Agents Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
            {/* Agent 1: Нейроблогер */}
            <div className="group relative bg-[#141210] rounded-2xl border border-[#3b2a13] overflow-hidden hover:border-[#f6ff00]/50 transition-all hover:scale-105">
              <img
                src={img08}
                alt="Нейроблогер"
                className="w-full h-48 object-cover"
              />
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#f6ff00]/20 to-[#f6ff00]/5 flex items-center justify-center border border-[#f6ff00]/20">
                    <span className="text-2xl">📝</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white">
                      Нейроблогер
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs bg-[#f6ff00]/20 text-[#f6ff00] px-2 py-1 rounded-full">
                        Масштабирование
                      </span>
                      <span className="text-xs text-[#C6A94C]">
                        $250K инвестировано
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-400 text-sm mb-3 leading-relaxed">
                  <strong className="text-[#f6ff00]">Проблема:</strong> Блогеры
                  тратят 40+ часов/неделю на создание контента
                </p>
                <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                  <strong className="text-[#f6ff00]">Решение:</strong> AI
                  генерирует видео с вашим цифровым двойником за 5 минут.
                  Клонирование голоса и лица, автосценарии, адаптация под
                  платформу.
                </p>
                <div className="grid grid-cols-3 gap-3 text-center pt-4 border-t border-[#3b2a13]">
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">
                      1,000+
                    </div>
                    <div className="text-xs text-gray-500">Пользователей</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">$45K</div>
                    <div className="text-xs text-gray-500">MRR</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">156%</div>
                    <div className="text-xs text-gray-500">Рост MoM</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Agent 2: Агент Репозитории */}
            <div className="group relative bg-[#141210] rounded-2xl border border-[#3b2a13] overflow-hidden hover:border-[#f6ff00]/50 transition-all hover:scale-105">
              <img
                src={img07}
                alt="Агент Репозитории"
                className="w-full h-48 object-cover"
              />
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                    <span className="text-2xl">💻</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white">
                      Агент Репозитории
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs bg-[#f6ff00]/20 text-[#f6ff00] px-2 py-1 rounded-full">
                        Рост
                      </span>
                      <span className="text-xs text-[#C6A94C]">
                        $180K инвестировано
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-400 text-sm mb-3 leading-relaxed">
                  <strong className="text-[#f6ff00]">Проблема:</strong>{' '}
                  Разработчики тратят 30% времени на рутину: code review, тесты,
                  документацию
                </p>
                <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                  <strong className="text-[#f6ff00]">Решение:</strong> AI
                  автоматизирует GitHub workflow от PR до деплоя. Smart code
                  review, автогенерация тестов, CI/CD интеграция.
                </p>
                <div className="flex justify-between text-center pt-4 border-t border-[#3b2a13]">
                  <div>
                    <div className="text-2xl font-bold text-[#f6ff00]">
                      500+
                    </div>
                    <div className="text-xs text-gray-500">Команд</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#f6ff00]">
                      $30K
                    </div>
                    <div className="text-xs text-gray-500">MRR</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#f6ff00]">80%</div>
                    <div className="text-xs text-gray-500">Retention</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Agent 3: Нейрозвонки */}
            <div className="group relative bg-[#141210] rounded-2xl border border-[#3b2a13] overflow-hidden hover:border-[#f6ff00]/50 transition-all hover:scale-105">
              <img
                src={img06}
                alt="Нейрозвонки"
                className="w-full h-48 object-cover"
              />
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                    <span className="text-2xl">📞</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white">
                      Нейрозвонки
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs bg-[#f6ff00]/20 text-[#f6ff00] px-2 py-1 rounded-full">
                        PMF достигнут
                      </span>
                      <span className="text-xs text-[#C6A94C]">
                        $150K инвестировано
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-400 text-sm mb-3 leading-relaxed">
                  <strong className="text-[#f6ff00]">Проблема:</strong> B2B
                  продажи требуют сотни звонков, 95% неэффективны
                </p>
                <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                  <strong className="text-[#f6ff00]">Решение:</strong> AI делает
                  персонализированные звонки, квалифицирует лиды, назначает
                  встречи. 23% conversion vs 2% у людей.
                </p>
                <div className="flex justify-between text-center pt-4 border-t border-[#3b2a13]">
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">50K+</div>
                    <div className="text-xs text-gray-500">Звонков</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#f6ff00]">
                      $20K
                    </div>
                    <div className="text-xs text-gray-500">MRR</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#f6ff00]">
                      3.5x
                    </div>
                    <div className="text-xs text-gray-500">Конверсия</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Agent 4: Нейротренер */}
            <div className="group relative bg-[#141210] rounded-2xl border border-[#3b2a13] overflow-hidden hover:border-[#f6ff00]/50 transition-all hover:scale-105">
              <img
                src={img05}
                alt="Нейротренер"
                className="w-full h-48 object-cover"
              />
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                    <span className="text-2xl">🎓</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white">
                      Нейротренер
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs bg-[#f6ff00]/20 text-[#f6ff00] px-2 py-1 rounded-full">
                        Seed
                      </span>
                      <span className="text-xs text-[#C6A94C]">
                        $120K инвестировано
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-400 text-sm mb-3 leading-relaxed">
                  <strong className="text-[#f6ff00]">Проблема:</strong>{' '}
                  Корпоративное обучение стоит $1,200+/год на сотрудника, но 70%
                  забывается
                </p>
                <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                  <strong className="text-[#f6ff00]">Решение:</strong>{' '}
                  Персональный AI-тренер адаптируется под скорость обучения.
                  Spaced repetition, геймификация, 4x улучшение retention.
                </p>
                <div className="grid grid-cols-3 gap-3 text-center pt-4 border-t border-[#3b2a13]">
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">200+</div>
                    <div className="text-xs text-gray-500">Компаний</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">$18K</div>
                    <div className="text-xs text-gray-500">MRR</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">90%</div>
                    <div className="text-xs text-gray-500">Completion</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Agent 5: Нейробиржа */}
            <div className="group relative bg-[#141210] rounded-2xl border border-[#3b2a13] overflow-hidden hover:border-[#f6ff00]/50 transition-all hover:scale-105">
              <img
                src={img09}
                alt="Нейробиржа"
                className="w-full h-48 object-cover"
              />
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                    <span className="text-2xl">📈</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white">Нейробиржа</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs bg-[#f6ff00]/20 text-[#f6ff00] px-2 py-1 rounded-full">
                        Beta
                      </span>
                      <span className="text-xs text-[#C6A94C]">
                        $200K инвестировано
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-400 text-sm mb-3 leading-relaxed">
                  <strong className="text-[#f6ff00]">Проблема:</strong>{' '}
                  Розничные трейдеры теряют 89% депозита в первый год из-за
                  эмоций
                </p>
                <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                  <strong className="text-[#f6ff00]">Решение:</strong> AI
                  анализирует 10,000+ сигналов/сек и торгует без эмоций. ML на
                  10 лет данных, sentiment analysis, risk management.
                </p>
                <div className="grid grid-cols-3 gap-3 text-center pt-4 border-t border-[#3b2a13]">
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">
                      $2.4M
                    </div>
                    <div className="text-xs text-gray-500">AUM</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">34%</div>
                    <div className="text-xs text-gray-500">Годовая ROI</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">150</div>
                    <div className="text-xs text-gray-500">Трейдеров</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Agent 6: Инстаграм Распаковщик */}
            <div className="group relative bg-[#141210] rounded-2xl border border-[#3b2a13] overflow-hidden hover:border-[#f6ff00]/50 transition-all hover:scale-105">
              <img
                src={img01}
                alt="Инстаграм Распаковщик"
                className="w-full h-48 object-cover"
              />
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                    <span className="text-2xl">📸</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white">
                      Инстаграм Распаковщик
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs bg-[#f6ff00]/20 text-[#f6ff00] px-2 py-1 rounded-full">
                        Масштабирование
                      </span>
                      <span className="text-xs text-[#C6A94C]">
                        $180K инвестировано
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-gray-400 text-sm mb-3 leading-relaxed">
                  <strong className="text-[#f6ff00]">Проблема:</strong> Блогеры
                  тратят часы на анализ контента конкурентов и трендов в
                  Instagram
                </p>
                <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                  <strong className="text-[#f6ff00]">Решение:</strong> AI
                  анализирует топ-посты, выявляет тренды, генерирует идеи
                  контента на основе успешных паттернов. Автоматический парсинг
                  и аналитика.
                </p>
                <div className="grid grid-cols-3 gap-3 text-center pt-4 border-t border-[#3b2a13]">
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">800+</div>
                    <div className="text-xs text-gray-500">Блогеров</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">$25K</div>
                    <div className="text-xs text-gray-500">MRR</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#f6ff00]">3.2x</div>
                    <div className="text-xs text-gray-500">Вовлечённость</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Market Section */}
      <section className="py-20 bg-[#0c0a09]">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-center gap-4 mb-12">
            <div className="w-16 h-16 rounded-xl bg-[#f6ff00]/10 flex items-center justify-center">
              <span className="text-3xl">📊</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-extrabold text-white">
              Рынок AI-Агентов
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto mb-16">
            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13]">
              <div className="text-5xl font-bold text-[#f6ff00] mb-2">$25B</div>
              <div className="text-gray-400 mb-4">TAM к 2025</div>
              <div className="text-sm text-gray-500">
                Total Addressable Market
              </div>
            </div>
            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13]">
              <div className="text-5xl font-bold text-[#f6ff00] mb-2">127%</div>
              <div className="text-gray-400 mb-4">CAGR</div>
              <div className="text-sm text-gray-500">Годовой рост рынка</div>
            </div>
            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13]">
              <div className="text-5xl font-bold text-[#f6ff00] mb-2">
                $150B
              </div>
              <div className="text-gray-400 mb-4">Рынок к 2030</div>
              <div className="text-sm text-gray-500">Прогноз роста</div>
            </div>
          </div>

          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                <span className="text-xl">🚀</span>
              </div>
              <h3 className="text-2xl font-bold text-white">Драйверы роста:</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3 bg-[#141210] p-4 rounded-lg border border-[#3b2a13]">
                <span className="text-2xl">✅</span>
                <div>
                  <div className="text-white font-semibold">
                    GPT-4/Claude доступны
                  </div>
                  <div className="text-sm text-gray-400">
                    AI становится массовым
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 bg-[#141210] p-4 rounded-lg border border-[#3b2a13]">
                <span className="text-2xl">✅</span>
                <div>
                  <div className="text-white font-semibold">
                    No-code инструменты
                  </div>
                  <div className="text-sm text-gray-400">
                    Снижен барьер входа
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 bg-[#141210] p-4 rounded-lg border border-[#3b2a13]">
                <span className="text-2xl">✅</span>
                <div>
                  <div className="text-white font-semibold">
                    Remote work рост
                  </div>
                  <div className="text-sm text-gray-400">
                    Спрос на автоматизацию
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 bg-[#141210] p-4 rounded-lg border border-[#3b2a13]">
                <span className="text-2xl">✅</span>
                <div>
                  <div className="text-white font-semibold">
                    AI API дешевеют
                  </div>
                  <div className="text-sm text-gray-400">-50% каждый год</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Competitive Advantages */}
      <section className="py-20 bg-gradient-to-br from-[#141210] to-[#0c0a09]">
        <div className="container mx-auto px-4">
          <h2 className="text-4xl md:text-5xl font-extrabold text-white text-center mb-12">
            💎 Почему DAO VIBEE?
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
            <div className="bg-[#0c0a09] p-8 rounded-2xl border border-[#3b2a13]">
              <div className="text-3xl mb-4">🧠</div>
              <h3 className="text-xl font-bold text-white mb-3">
                AI-first expertise
              </h3>
              <ul className="space-y-2 text-gray-400">
                <li>✓ Команда построила 50+ AI-агентов</li>
                <li>✓ Понимаем техстек: LangChain, vector DB, fine-tuning</li>
                <li>✓ In-house AI анализирует каждый питч</li>
              </ul>
            </div>

            <div className="bg-[#0c0a09] p-8 rounded-2xl border border-[#3b2a13]">
              <div className="text-3xl mb-4">⚡</div>
              <h3 className="text-xl font-bold text-white mb-3">
                Быстрые решения
              </h3>
              <ul className="space-y-2 text-gray-400">
                <li>✓ Investment committee: AI + 1 человек</li>
                <li>✓ Решение за 7 дней vs 3 месяца у традиционных VC</li>
                <li>✓ $10K-$100K чеки: оптимально для AI-агентов</li>
              </ul>
            </div>

            <div className="bg-[#0c0a09] p-8 rounded-2xl border border-[#3b2a13]">
              <div className="text-3xl mb-4">🛠️</div>
              <h3 className="text-xl font-bold text-white mb-3">
                Операционная помощь
              </h3>
              <ul className="space-y-2 text-gray-400">
                <li>✓ Shared infrastructure: API ключи, hosting, monitoring</li>
                <li>✓ AI toolkit: готовые модули для быстрого старта</li>
                <li>✓ Community of AI builders: 1,000+ разработчиков</li>
              </ul>
            </div>

            <div className="bg-[#0c0a09] p-8 rounded-2xl border border-[#3b2a13]">
              <div className="mb-4">
                <div className="w-14 h-14 rounded-xl bg-[#f6ff00]/10 flex items-center justify-center">
                  <span className="text-2xl">📊</span>
                </div>
              </div>
              <h3 className="text-xl font-bold text-white mb-3">
                Data network effects
              </h3>
              <ul className="space-y-2 text-gray-400">
                <li>✓ 200+ агентов → уникальные insights</li>
                <li>✓ Sharing best practices между портфелем</li>
                <li>✓ Cross-pollination идей</li>
              </ul>
            </div>
          </div>

          <div className="mt-16 max-w-4xl mx-auto">
            <h3 className="text-2xl font-bold text-white text-center mb-8">
              vs Традиционные VC и Акселераторы
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-red-900/20 border border-red-900/30 p-6 rounded-xl">
                <h4 className="text-lg font-bold text-red-400 mb-3">
                  ❌ Традиционные VC
                </h4>
                <ul className="space-y-2 text-gray-400 text-sm">
                  <li>• Не понимают AI-специфику</li>
                  <li>• Слишком большие чеки ($500K+)</li>
                  <li>• Долгий due diligence (3-6 месяцев)</li>
                </ul>
              </div>
              <div className="bg-red-900/20 border border-red-900/30 p-6 rounded-xl">
                <h4 className="text-lg font-bold text-red-400 mb-3">
                  ❌ Accelerators (YC, Techstars)
                </h4>
                <ul className="space-y-2 text-gray-400 text-sm">
                  <li>• Не специализируются на AI</li>
                  <li>• Фокус на B2C, а не AI-tools</li>
                  <li>• Нет операционной помощи с AI</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Financials */}
      <section className="py-20 bg-[#0c0a09]">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-center gap-4 mb-12">
            <div className="w-16 h-16 rounded-xl bg-[#f6ff00]/10 flex items-center justify-center">
              <span className="text-3xl">💰</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-extrabold text-white">
              Финансы и Возврат
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto mb-16">
            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13] text-center">
              <div className="text-5xl font-bold text-[#f6ff00] mb-2">45%</div>
              <div className="text-gray-400 mb-2">Target IRR</div>
              <div className="text-sm text-gray-500">Годовая доходность</div>
            </div>
            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13] text-center">
              <div className="text-5xl font-bold text-[#f6ff00] mb-2">3.5x</div>
              <div className="text-gray-400 mb-2">MOIC через 5 лет</div>
              <div className="text-sm text-gray-500">
                Multiple on Invested Capital
              </div>
            </div>
            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13] text-center">
              <div className="text-5xl font-bold text-[#f6ff00] mb-2">10x</div>
              <div className="text-gray-400 mb-2">Best case через 7 лет</div>
              <div className="text-sm text-gray-500">
                Максимальный потенциал
              </div>
            </div>
          </div>

          <div className="max-w-4xl mx-auto">
            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13] mb-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                  <span className="text-xl">📊</span>
                </div>
                <h3 className="text-2xl font-bold text-white">
                  Бизнес-модель фонда:
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="text-[#f6ff00] font-semibold mb-2">
                    2% management fee
                  </div>
                  <div className="text-sm text-gray-400">
                    Ежегодная плата за управление
                  </div>
                </div>
                <div>
                  <div className="text-[#f6ff00] font-semibold mb-2">
                    20% carry
                  </div>
                  <div className="text-sm text-gray-400">
                    После 8% hurdle rate
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#141210] p-8 rounded-2xl border border-[#3b2a13]">
              <h3 className="text-2xl font-bold text-white mb-6">
                💼 Текущий статус:
              </h3>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">✅</span>
                  <div>
                    <div className="text-white font-semibold">$1M invested</div>
                    <div className="text-sm text-gray-400">
                      Из personal funds
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-2xl">✅</span>
                  <div>
                    <div className="text-white font-semibold">
                      $120K MRR портфеля
                    </div>
                    <div className="text-sm text-gray-400">
                      Совокупная выручка агентов
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-2xl">✅</span>
                  <div>
                    <div className="text-white font-semibold">
                      6 активных агентов масштабируются
                    </div>
                    <div className="text-sm text-gray-400">
                      Proven product-market fit
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#f6ff00]/10 flex items-center justify-center">
                    <span className="text-lg">🎯</span>
                  </div>
                  <div>
                    <div className="text-white font-semibold">
                      Fundraising: $10M Fund I
                    </div>
                    <div className="text-sm text-gray-400">
                      Открыт для инвесторов
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-br from-[#141210] to-[#0c0a09]">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-4">
            Готовы инвестировать в будущее AI?
          </h2>
          <p className="text-xl text-gray-400 mb-8 max-w-2xl mx-auto">
            Присоединяйтесь к фонду, который меняет индустрию
          </p>

          <div className="flex flex-col md:flex-row gap-4 justify-center">
            <button className="px-8 py-4 bg-[#f6ff00] text-black font-bold text-lg rounded-xl hover:bg-[#e6ef00] transition-all hover:scale-105 hover:shadow-[0_0_20px_rgba(246,255,0,0.4)] flex items-center gap-2">
              <span className="text-xl">💰</span>
              Инвестировать сейчас
            </button>
            <button className="px-8 py-4 border-2 border-[#f6ff00] text-[#f6ff00] font-bold text-lg rounded-xl hover:bg-[#f6ff00] hover:text-black transition-all flex items-center gap-2">
              <span className="text-xl">📄</span>
              Скачать pitch deck
            </button>
          </div>

          <div className="mt-12 flex flex-col md:flex-row justify-center gap-8 text-gray-400">
            <div>
              <div className="text-3xl font-bold text-[#f6ff00]">$5M</div>
              <div className="text-sm">Привлекаем сейчас</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-[#f6ff00]">6→25</div>
              <div className="text-sm">Агентов к 2027</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-[#f6ff00]">45%</div>
              <div className="text-sm">Target IRR</div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-[#0c0a09] border-t border-[#3b2a13]">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
              <div>
                <h3 className="text-xl font-bold text-white mb-4">DAO VIBEE</h3>
                <p className="text-gray-400 text-sm">
                  Децентрализованный Фонд AI-Агентов
                </p>
                <p className="text-gray-400 text-sm mt-2">
                  Первый фонд в СНГ, инвестирующий ТОЛЬКО в AI-агенты
                </p>
              </div>
              <div>
                <h4 className="text-lg font-bold text-white mb-4">Контакты</h4>
                <div className="space-y-2 text-sm text-gray-400">
                  <p className="flex items-center gap-2">
                    <span className="text-sm">📧</span> invest@vibee.fund
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="text-sm">📅</span> calendly.com/vibee-fund
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="text-sm">📄</span> Data room для инвесторов
                  </p>
                </div>
              </div>
              <div>
                <h4 className="text-lg font-bold text-white mb-4">
                  Инвестиции
                </h4>
                <div className="space-y-2 text-sm text-gray-400">
                  <p className="flex items-center gap-2">
                    <span className="text-sm">💰</span> Минимум: $100K (angels)
                  </p>
                  <p className="ml-5">$250K (institutions)</p>
                  <p className="flex items-center gap-2">
                    <span className="text-sm">🎯</span> Fund size: $10M
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-8 border-t border-[#3b2a13] text-center text-gray-500">
              <p>© 2025 DAO VIBEE. Децентрализованный Фонд AI-Агентов</p>
              <p className="mt-2 text-sm flex items-center gap-2">
                <span className="text-xs">🚀</span> Инвестируем в будущее
                искусственного интеллекта
              </p>
            </div>
          </div>
        </div>
      </footer>
    </main>
  )
}
