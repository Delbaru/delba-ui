// Объявления ассетов для самостоятельной проверки библиотеки (`tsconfig.json` рядом).
// В приложении их даёт сборщик; здесь — минимальный честный контракт.

declare module '*.module.scss' {
  const classes: { readonly [className: string]: string };
  export default classes;
}

declare module '*.svg' {
  const content: string | { src: string; width: number; height: number };
  export default content;
}

declare module '*.module.css' {
  const classes: { readonly [className: string]: string };
  export default classes;
}

// Стили сторонних пакетов, подгружаемые лениво (лайтбокс): импорт ради побочного эффекта.
declare module '*.css';
