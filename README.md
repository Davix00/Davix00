<!--
  Perfil de GitHub de David Galavíz García, con el sistema de diseño "Comprobante" de
  https://www.davidgalaviz.com. Las imágenes propias van en claro/oscuro; la terminal y el
  camioncito, también en versión de celular:
    - assets/*.svg: se generan con `node scripts/generar.mjs`.
    - assets/stockpilot-*.webp: capturas reales de la app web (What to buy, detalle de un producto),
      a 800x418: el doble de los 386 px a los que se ven y la proporción de la imagen de al lado (1200x627).
    - Rama output: camioncito (y culebrita, que se conserva para comparar), que generan a diario
      los workflows de .github/workflows.

  El orden de los <source> importa: la versión oscura de escritorio va primero. Con un tema fijo,
  GitHub reemplaza el media de las fuentes oscuras (se pierde el ancho) y gana la primera.
-->

Full stack developer in Puebla, Mexico. I build purchasing, inventory, and Carta Porte (Mexico's digital bill of lading) software with **.NET, C#, and SQL Server**, and web tools with **React and TypeScript**. Creator of [CartaPorteGuard](https://cartaporteguard.davidgalaviz.com).

<picture>
  <source media="(prefers-color-scheme: dark) and (min-width: 601px)" srcset="assets/terminal-oscuro.svg">
  <source media="(prefers-color-scheme: dark)" srcset="assets/terminal-movil-oscuro.svg">
  <source media="(max-width: 600px)" srcset="assets/terminal-movil-claro.svg">
  <img alt="PowerShell terminal running winfetch. david@PUEBLA. OS: Windows 11. Shell: PowerShell. Editor: VS Code. Stack: .NET, C#, SQL Server, React, TypeScript. Databases: SQL Server. Current projects: StockPilot and CartaPorteGuard. Uptime: since age 10 (tech support with my dad). Portfolio: davidgalaviz.com." src="assets/terminal-claro.svg" width="656">
</picture>

## § 01 · Featured projects

<table align="left">
<tr>
<td width="412" height="430" valign="top">

### [StockPilot](https://stockpilot.lemonrock-21c67443.centralus.azurecontainerapps.io)

<p>
  <a href="https://stockpilot.lemonrock-21c67443.centralus.azurecontainerapps.io"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/stockpilot-oscuro.webp"><img alt="StockPilot web app, detail of a suggested purchase: buy 620 units of the air spring ASP-61606 from Folded Crane Auto Parts for $107,700. A bar shows 628 on hand, 0 on the way, 620 missing, and the reorder point at 1,153." src="assets/stockpilot-claro.webp" width="100%"></picture></a>
</p>

Purchasing and inventory web app: suggests what to buy, when, and how much, and explains why.

`.NET 10` `SQL Server` `React` `TypeScript`

[![CI](https://github.com/Davix00/StockPilot/actions/workflows/ci.yml/badge.svg)](https://github.com/Davix00/StockPilot/actions/workflows/ci.yml) · [Live demo ↗](https://stockpilot.lemonrock-21c67443.centralus.azurecontainerapps.io) · [View code ↗](https://github.com/Davix00/StockPilot)

</td>
</tr>
</table>

<table align="left">
<tr>
<td width="412" height="430" valign="top">

### [CartaPorteGuard](https://cartaporteguard.davidgalaviz.com)

<p>
  <a href="https://cartaporteguard.davidgalaviz.com"><img alt="CartaPorteGuard preview (in Spanish): classify, validate, and stamp without surprises" src="https://cartaporteguard.davidgalaviz.com/og.png" width="100%"></a>
</p>

Web tool for Carta Porte 3.1: suggests product codes and validates your lists without uploading files.

`React 19` `TypeScript` `Vite` `Web Workers`

[![CI](https://github.com/Davix00/CartaPorteGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/Davix00/CartaPorteGuard/actions/workflows/ci.yml) · [Live demo ↗](https://cartaporteguard.davidgalaviz.com) · [View code ↗](https://github.com/Davix00/CartaPorteGuard)

</td>
</tr>
</table>

<br clear="all">

### [Portfolio](https://www.davidgalaviz.com/en)

My resume as a website: experience, projects, and contact.

`Next.js` `TypeScript` `Tailwind CSS`

[davidgalaviz.com ↗](https://www.davidgalaviz.com/en)

## § 02 · Activity

<picture>
  <source media="(prefers-color-scheme: dark) and (min-width: 601px)" srcset="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-oscuro.svg">
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-movil-oscuro.svg">
  <source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-movil-claro.svg">
  <img alt="Small delivery truck that drives along the GitHub contribution grid and drops a stack of packages on each day with public contributions." src="https://raw.githubusercontent.com/Davix00/Davix00/output/camioncito/camioncito-claro.svg" width="100%">
</picture>

## § 03 · Contact

<p>
  <a href="https://www.davidgalaviz.com/en"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/boton-portfolio-oscuro.svg"><img alt="Portfolio: davidgalaviz.com" src="assets/boton-portfolio-claro.svg" height="44"></picture></a>
  <a href="https://www.linkedin.com/in/davidgalavizgarcia"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/boton-linkedin-oscuro.svg"><img alt="LinkedIn: davidgalavizgarcia" src="assets/boton-linkedin-claro.svg" height="44"></picture></a>
  <a href="https://cartaporteguard.davidgalaviz.com"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/boton-cartaporteguard-oscuro.svg"><img alt="CartaPorteGuard: demo" src="assets/boton-cartaporteguard-claro.svg" height="44"></picture></a>
</p>
