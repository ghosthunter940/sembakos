const TOKO_CONFIG = {
    logoUrl: 'asset/7.png',
    bannerUrl: 'asset/6.png',
    galleryImages: ['asset/3.png', 'asset/4.png', 'asset/2.png', 'asset/1.png']
};

let currentSlide = 0;
const slides = [TOKO_CONFIG.bannerUrl, ...TOKO_CONFIG.galleryImages];

const initHeroCarousel = () => {
    const carousel = document.getElementById('hero-carousel');
    const indicators = document.querySelector('.hero-indicators');
    const navBtns = document.querySelectorAll('.hero-nav-btn');

    if (!carousel || !indicators) return;

    // Create slides
    carousel.innerHTML = '';
    slides.forEach((slide, idx) => {
        const slideEl = document.createElement('div');
        slideEl.className = 'min-w-full h-full bg-cover bg-center flex-shrink-0';
        slideEl.style.backgroundImage = `url('${slide}')`;
        carousel.appendChild(slideEl);

        // Create indicator
        const dot = document.createElement('button');
        dot.className = `hero-indicator w-2 h-2 rounded-full transition-all duration-300 ${idx === 0 ? 'bg-indigo-600 w-6' : 'bg-white/50 hover:bg-white/80'}`;
        dot.dataset.slide = idx;
        dot.addEventListener('click', () => goToSlide(idx));
        indicators.appendChild(dot);
    });

    const goToSlide = (n) => {
        currentSlide = (n + slides.length) % slides.length;
        carousel.style.transform = `translateX(-${currentSlide * 100}%)`;

        document.querySelectorAll('.hero-indicator').forEach((dot, idx) => {
            dot.classList.toggle('bg-indigo-600', idx === currentSlide);
            dot.classList.toggle('w-6', idx === currentSlide);
            dot.classList.toggle('bg-white/50', idx !== currentSlide);
        });
    };

    // Navigation
    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const direction = btn.dataset.direction;
            goToSlide(direction === 'next' ? currentSlide + 1 : currentSlide - 1);
        });
    });

    // Auto play
    setInterval(() => {
        goToSlide(currentSlide + 1);
    }, 5000);
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', initHeroCarousel);
