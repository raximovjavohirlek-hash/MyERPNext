const fs = require('fs');
const path = require('path');

const srcDirs = [
    path.join(__dirname, 'src/components/pos'),
    path.join(__dirname, 'src/app/admin'),
    path.join(__dirname, 'src/components/admin')
];

const colorMap = {
    // Backgrounds
    'bg-gray-50': 'dark:bg-slate-950',
    'bg-gray-100': 'dark:bg-slate-900',
    'bg-gray-200': 'dark:bg-slate-800',
    'bg-white': 'dark:bg-slate-950',
    'bg-[#F8FAFC]': 'dark:bg-slate-950',
    // Text
    'text-gray-900': 'dark:text-gray-50',
    'text-gray-800': 'dark:text-gray-200',
    'text-gray-700': 'dark:text-gray-300',
    'text-gray-600': 'dark:text-gray-400',
    'text-gray-500': 'dark:text-gray-500',
    'text-black': 'dark:text-white',
    // Borders
    'border-gray-100': 'dark:border-slate-800',
    'border-gray-200': 'dark:border-slate-800',
    'border-gray-300': 'dark:border-slate-700',
    'border-[#E2E8F0]': 'dark:border-slate-800',
};

function processFile(filePath) {
    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Use regex to find className attributes
    const classNameRegex = /className=(["'`])(.*?)(\1|\})/g;

    // Sometimes className is a template literal with expressions: className={`... ${...} ...`}
    // Instead of parsing the AST, simply replace whole words corresponding to Tailwind color classes
    for (const [lightClass, darkClass] of Object.entries(colorMap)) {
        // Find lightClass that is NOT preceded by 'dark:' and NOT followed closely by its dark equivalent
        const regex = new RegExp(`(?<!dark:)\\b${lightClass.replace(/\[/g, '\\[').replace(/\]/g, '\\]')}\\b(?!\\s*dark:bg-)(?!\\s*dark:text-)(?!\\s*dark:border-)`, 'g');

        content = content.replace(regex, `${lightClass} ${darkClass}`);
    }

    // Special case for POSClient: 'bg-gray-800 hover:bg-gray-900' for active category button
    if (filePath.includes('POSClient.tsx')) {
        content = content.replace(/'bg-gray-800 hover:bg-gray-900 shadow-md'/g, "'bg-gray-800 hover:bg-gray-900 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200 shadow-md text-white'");
    }

    if (content !== original) {
        fs.writeFileSync(filePath, content);
        console.log(`Updated ${filePath}`);
    }
}

function traverse(dir) {
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            traverse(fullPath);
        } else {
            processFile(fullPath);
        }
    }
}

srcDirs.forEach(traverse);
console.log('Done mapping dark mode classes.');
