import { Layout } from './components/Layout'
import { useRoute } from './hooks/router'
import { useStore } from './storage/store'
import { Home } from './pages/Home'
import { Cleaning } from './pages/Cleaning'
import { Planner } from './pages/Planner'
import { Menu } from './pages/Menu'
import { Shopping } from './pages/Shopping'
import { Printables } from './pages/Printables'
import { Inspiration } from './pages/Inspiration'
import { Encyclopedia } from './pages/Encyclopedia'
import { Finance } from './pages/Finance'
import { Habits } from './pages/Habits'
import { More, Settings } from './pages/More'
import { InstallHelp } from './components/InstallHint'

export default function App() {
  const route = useRoute()
  const { ready } = useStore()
  const parts = route.split('/').filter(Boolean)
  const base = parts[0] ?? ''

  let page
  switch (base) {
    case '': page = <Home />; break
    case 'cleaning': page = <Cleaning />; break
    case 'planner': page = <Planner key={parts[1] ?? 'planner'} itemId={parts[1]} />; break
    case 'menu': page = <Menu />; break
    case 'shopping': page = <Shopping />; break
    case 'print': page = <Printables id={parts[1]} />; break
    case 'inspiration': page = <Inspiration />; break
    case 'encyclopedia': page = <Encyclopedia />; break
    case 'finance': page = <Finance />; break
    case 'habits': page = <Habits />; break
    case 'more': page = <More />; break
    case 'install': page = <InstallHelp />; break
    case 'settings': page = <Settings />; break
    default:
      page = (
        <div className="page">
          <h1>Страница не найдена</h1>
          <a className="btn primary" href="#/">На главную</a>
        </div>
      )
  }

  return <Layout route={route}>{ready ? page : <div className="loading">Загрузка…</div>}</Layout>
}
