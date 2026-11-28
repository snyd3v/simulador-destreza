import './ui/styles.css'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('No se encontró el contenedor #app')

app.innerHTML = `<h1>Simulador de destreza motriz</h1>`
