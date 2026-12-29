import { useEffect, useState } from 'react'
import { IconBuilding, IconChevronDown, IconRefresh } from '@tabler/icons-react'
import { Buyer, Progress, Scenarios } from './components/InfoPanels'
import { Inspect } from './components/Inspect'
import { PendingBanner, Products } from './components/Products'
import { Invoice, RequestHeader, Timeline } from './components/Summary'
import { buildView, initial, order, readScenario, scenarioQuery, type Scenario } from './domain/order'

type Panel = 'buyer' | 'progress' | 'demo' | number | null

export function App() {
  const [scenario, setScenario] = useState(() => readScenario(window.location.search))
  const [panel, setPanel] = useState<Panel>(null)
  const view = buildView(scenario)
  const item = view.items.find((line) => line.id === panel)
  const highlighted = view.unpriced.length === 1 ? view.unpriced[0] : undefined
  const simulated = scenario.stage !== initial.stage || scenario.payment !== initial.payment
  const onClose = () => setPanel(null)
  const onBuyer = () => setPanel('buyer')
  const onProgress = () => setPanel('progress')
  const onDemo = () => setPanel('demo')
  const onInspect = (id: number) => setPanel(id)

  useEffect(() => {
    document.title = 'Заявка № ' + order.number + ' · Гектор'
    function restore() {
      setScenario(readScenario(window.location.search))
      setPanel(null)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  function apply(next: Scenario) {
    const path = window.location.pathname + scenarioQuery(next)
    if (path !== window.location.pathname + window.location.search) {
      window.history.pushState(null, '', path)
    }
    setPanel(null)
    setScenario(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <div className="shell">
      <a className="skip" href="#items">
        К списку товаров
      </a>
      <header className="masthead">
        <div className="brand">
          <img
            alt="Гектор"
            src={import.meta.env.BASE_URL + 'images/brand.webp'}
            width="200"
            height="32"
          />
          <span>Кабинет покупателя</span>
        </div>
        <button className="company" onClick={onBuyer} aria-haspopup="dialog">
          <IconBuilding size={25} aria-hidden stroke={1.8} />
          <span>{order.payer.name}</span>
          <IconChevronDown size={20} aria-hidden stroke={2.25} />
        </button>
      </header>
      {simulated && (
        <div className="demo-strip">
          <span>Демо-режим</span>
          <button onClick={() => apply(initial)}>
            <IconRefresh size={16} aria-hidden />
            Вернуть исходную заявку
          </button>
        </div>
      )}
      <main className="order-layout">
        <RequestHeader view={view} onProgress={onProgress} />
        <aside className="summary">
          <Invoice view={view} />
          <Timeline view={view} onProgress={onProgress} onBuyer={onBuyer} onDemo={onDemo} />
        </aside>
        {highlighted && <PendingBanner line={highlighted} onInspect={onInspect} />}
        <div id="items" tabIndex={-1}>
          <Products view={view} onInspect={onInspect} />
          <footer className="list-end">
            <span>Иллюстрации для примера. Нажмите на товар, чтобы сверить его с заявкой.</span>
            <button
              className="text-button"
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                    ? 'instant'
                    : 'smooth',
                })
              }
            >
              Наверх
            </button>
          </footer>
        </div>
      </main>
      {item && <Inspect item={item} view={view} onInspect={onInspect} onClose={onClose} />}
      {panel === 'buyer' && <Buyer onClose={onClose} />}
      {panel === 'progress' && <Progress view={view} onInspect={onInspect} onClose={onClose} />}
      {panel === 'demo' && <Scenarios scenario={scenario} onApply={apply} onClose={onClose} />}
    </div>
  )
}
