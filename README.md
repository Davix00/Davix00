<!--
  Perfil de GitHub de David Galavíz García, con el sistema de diseño "Comprobante" de
  https://www.davidgalaviz.com. Las imágenes propias van en claro/oscuro; CartaPorteGuard,
  la terminal y el camioncito, también en versión de celular:
    - assets/*.svg: se generan con `node scripts/generar.mjs`.
    - assets/stockpilot-*.webp: capturas reales de la app web (What to buy, detalle de un producto),
      a 800x418: el doble de los 386 px a los que se ven y la proporción de la imagen de al lado (portafolio-*.svg).
    - Rama output: camioncito (y culebrita, que se conserva para comparar), que generan a diario
      los workflows de .github/workflows.

  El orden de los <source> importa: la versión oscura de escritorio va primero. Con un tema fijo,
  GitHub reemplaza el media de las fuentes oscuras (se pierde el ancho) y gana la primera.
  CartaPorteGuard cambia a su versión angosta en 1011 px, no en 600: entre esos anchos GitHub deja
  el perfil a dos columnas y la imagen de escritorio quedaría ilegible. Por lo mismo, la terminal
  tiene una versión intermedia (terminal-medio) de 601 a 1099 px, donde la columna mide de 398 a 685 px.
-->

Full stack developer in Puebla, Mexico. I build purchasing, inventory, and Carta Porte (Mexico's digital bill of lading) software with **.NET, C#, and SQL Server**, and web tools with **React and TypeScript**. Creator of [CartaPorteGuard](https://cartaporteguard.davidgalaviz.com).

## § 01 · About

<picture>
  <source media="(prefers-color-scheme: dark) and (min-width: 1100px)" srcset="assets/terminal-oscuro.svg">
  <source media="(prefers-color-scheme: dark) and (min-width: 601px)" srcset="assets/terminal-medio-oscuro.svg">
  <source media="(prefers-color-scheme: dark)" srcset="assets/terminal-movil-oscuro.svg">
  <source media="(max-width: 600px)" srcset="assets/terminal-movil-claro.svg">
  <source media="(max-width: 1099px)" srcset="assets/terminal-medio-claro.svg">
  <img alt="PowerShell terminal running winfetch. david@PUEBLA. OS: Windows 11. Shell: PowerShell. Editor: VS Code. Stack: .NET, C#, SQL Server, React, TypeScript. Databases: SQL Server. Current projects: StockPilot and CartaPorteGuard. Uptime: since age 10 (tech support with my dad). Portfolio: davidgalaviz.com." src="assets/terminal-claro.svg" width="100%">
</picture>

## § 02 · Featured projects

<p><a href="https://cartaporteguard.davidgalaviz.com"><picture>
  <source media="(prefers-color-scheme: dark) and (min-width: 1012px)" srcset="assets/cartaporteguard-oscuro.svg">
  <source media="(prefers-color-scheme: dark)" srcset="assets/cartaporteguard-movil-oscuro.svg">
  <source media="(max-width: 1011px)" srcset="assets/cartaporteguard-movil-claro.svg">
  <img alt="CartaPorteGuard, web tool. You type the product: AMORTIGUADOR DELANTERO PARA CAMION (front shock absorber for trucks). You get its official code: 25172003, Truck shock absorbers, 95% match." src="assets/cartaporteguard-claro.svg" width="100%">
</picture></a></p>

In Mexico, goods that travel by road need a tax document with an official code for every product: there are **48,757 codes**, and this tool suggests the right one as you type.

Runs in the browser, without uploading your files: 20,000 rows in about 2 s and 69 validation rules.

`React 19` `TypeScript` `Vite` `Web Workers`

[![CI](https://github.com/Davix00/CartaPorteGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/Davix00/CartaPorteGuard/actions/workflows/ci.yml) · [Use the tool ↗](https://cartaporteguard.davidgalaviz.com) · [View code ↗](https://github.com/Davix00/CartaPorteGuard)

<table align="left">
<tr>
<td width="412" height="430" valign="top">

### [StockPilot](https://stockpilot.davidgalaviz.com)

<p>
  <a href="https://stockpilot.davidgalaviz.com"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/stockpilot-oscuro.webp"><img alt="StockPilot web app, detail of a suggested purchase: buy 620 units of the air spring ASP-61606 from Folded Crane Auto Parts for $107,700. A bar shows 628 on hand, 0 on the way, 620 missing, and the reorder point at 1,153." src="assets/stockpilot-claro.webp" width="100%"></picture></a>
</p>

Purchasing and inventory web app: suggests what to buy, when, and how much, and explains why.

`.NET 10` `SQL Server` `React` `TypeScript`

[![CI](https://github.com/Davix00/StockPilot/actions/workflows/ci.yml/badge.svg)](https://github.com/Davix00/StockPilot/actions/workflows/ci.yml) · [Live demo ↗](https://stockpilot.davidgalaviz.com) · [View code ↗](https://github.com/Davix00/StockPilot)

</td>
</tr>
</table>

<table align="left">
<tr>
<td width="412" height="430" valign="top">

### [Portfolio](https://www.davidgalaviz.com/en)

<p>
  <a href="https://www.davidgalaviz.com/en"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/portafolio-oscuro.svg"><img alt="Index of davidgalaviz.com: 01 Experience, 02 Projects, 03 About, 04 Contact." src="assets/portafolio-claro.svg" width="100%"></picture></a>
</p>

My resume as a website: experience, projects, and contact.

`Next.js` `TypeScript` `Tailwind CSS`

[Visit site ↗](https://www.davidgalaviz.com/en)

</td>
</tr>
</table>

<br clear="all">

## § 03 · Activity

<picture>
  <source media="(prefers-color-scheme: dark) and (min-width: 601px)" srcset="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-oscuro.svg">
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-movil-oscuro.svg">
  <source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-movil-claro.svg">
  <img alt="Small delivery truck that drives along the GitHub contribution grid and drops a stack of packages on each day with public contributions." src="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-claro.svg" width="100%">
</picture>

## § 04 · Contact

<p>
  <a href="https://www.davidgalaviz.com/en"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/boton-portfolio-oscuro.svg"><img alt="Portfolio: davidgalaviz.com" src="assets/boton-portfolio-claro.svg" height="44"></picture></a>
  <a href="https://www.linkedin.com/in/davidgalavizgarcia"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/boton-linkedin-oscuro.svg"><img alt="LinkedIn: davidgalavizgarcia" src="assets/boton-linkedin-claro.svg" height="44"></picture></a>
  <a href="https://cartaporteguard.davidgalaviz.com"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/boton-cartaporteguard-oscuro.svg"><img alt="CartaPorteGuard: tool" src="assets/boton-cartaporteguard-claro.svg" height="44"></picture></a>
</p>
