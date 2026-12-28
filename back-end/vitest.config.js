import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        // Baza separata: testele sterg tot ce gasesc in ea
        // Limitele de cereri sunt marite, altfel testele s-ar bloca singure
        env: { DB_NAME: 'tw_db_test', PORT: '0', API_RATE_LIMIT: '100000', LOGIN_RATE_LIMIT: '100000' },
        globalSetup: './tests/globalSetup.js',
        // Toate fisierele folosesc aceeasi baza, deci ruleaza pe rand
        fileParallelism: false,
        coverage: {
            include: ['config/**', 'controllers/**', 'models/**', 'routes/**', 'server.js'],
            exclude: ['config/db.js']
        }
    }
});
