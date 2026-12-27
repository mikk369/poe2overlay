import { economyServer } from './server.ts'

const port = Number(process.env.PORT ?? 8787)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT')
economyServer(process.env.KILLROY_CONTACT ?? '').listen(port, '127.0.0.1', () => {
  console.log('killroy economy listening on 127.0.0.1:' + port)
})
