import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LogOut,
  Minus,
  PenLine,
  Plus,
  ShoppingBag,
} from 'lucide-react'

const productArt = {
  1: {
    image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1100&q=85',
    label: '01 / PAPEL',
    className: 'art-paper',
  },
  2: {
    image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1100&q=85',
    label: '02 / ESCRITA',
    className: 'art-writing',
  },
  3: {
    image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1100&q=85',
    label: '03 / ORGANIZAÇÃO',
    className: 'art-creative',
  },
}

const formatPrice = (cents) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)

async function readResponse(response) {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || 'Não foi possível concluir. Tente novamente.')
  }
  return payload
}

function Brand({ compact = false }) {
  return (
    <a className={`brand${compact ? ' brand-compact' : ''}`} href="/" aria-label="Folha, início">
      <span className="brand-mark"><PenLine size={19} strokeWidth={2.2} /></span>
      <span>folha<span className="brand-period">.</span></span>
    </a>
  )
}

function Login({ onLogin }) {
  const [username, setUsername] = useState('cliente')
  const [password, setPassword] = useState('password')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setIsLoading(true)
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      })
      await readResponse(response)
      onLogin(username)
    } catch (requestError) {
      setError(requestError.message === 'Failed to fetch'
        ? 'Não foi possível conectar à loja. Tente novamente em instantes.'
        : requestError.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="login-page">
      <header className="login-topbar"><Brand /></header>
      <div className="login-layout">
        <section className="login-art" aria-label="Papelaria Folha">
          <img
            src="https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1800&q=90"
            alt="Cadernos e materiais de escrita sobre uma mesa"
          />
          <div className="art-caption">
            <span>OBJETOS PARA O SEU DIA</span>
            <p>Ideias que<br />ganham papel.</p>
          </div>
          <span className="art-index">F. / 01</span>
        </section>

        <section className="login-panel">
          <div className="login-form-wrap">
            <span className="eyebrow"><span className="eyebrow-dot" /> ACESSO DO CLIENTE</span>
            <h1>Que bom<br />ter você <em>de volta.</em></h1>
            <p className="login-intro">Entre para escolher algo novo para a sua rotina.</p>
            <form onSubmit={submit} className="login-form" data-testid="login-form">
              <label htmlFor="username">Usuário</label>
              <input
                id="username"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                data-testid="login-username"
              />
              <label htmlFor="password">Senha</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                data-testid="login-password"
              />
              {error && <p className="form-error" role="alert" data-testid="login-error">{error}</p>}
              <button className="button button-dark login-submit" type="submit" disabled={isLoading} data-testid="login-submit">
                <span>{isLoading ? 'Entrando...' : 'Entrar na loja'}</span>
                <ArrowRight size={18} />
              </button>
            </form>
            <p className="login-footnote">Feito com calma, em cada detalhe.</p>
          </div>
          <span className="login-side-note">PAPELARIA INDEPENDENTE · DESDE 2024</span>
        </section>
      </div>
    </main>
  )
}

function ProductCard({ product, index, quantity, onQuantityChange, onOrder, isOrdering }) {
  const art = productArt[product.id] || productArt[1]

  return (
    <article className="product-card" data-testid={`product-${product.id}`}>
      <div className={`product-image ${art.className}`}>
        <img src={art.image} alt={product.name} loading="lazy" />
        <span className="image-label">{art.label}</span>
        <span className="product-number">0{index + 1}</span>
      </div>
      <div className="product-info">
        <div className="product-heading">
          <div>
            <p className="product-category">FOLHA · SELEÇÃO</p>
            <h2>{product.name}</h2>
          </div>
          <span className="product-price">{formatPrice(product.price_cents)}</span>
        </div>
        <p className="product-description">{product.description}</p>
        <div className="product-actions">
          <div className="quantity-control" aria-label={`Quantidade de ${product.name}`}>
            <button
              type="button"
              aria-label={`Diminuir quantidade de ${product.name}`}
              title="Diminuir quantidade"
              onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
              disabled={quantity <= 1 || isOrdering}
              data-testid={`quantity-decrease-${product.id}`}
            ><Minus size={15} /></button>
            <span aria-live="polite" data-testid={`quantity-${product.id}`}>{quantity}</span>
            <button
              type="button"
              aria-label={`Aumentar quantidade de ${product.name}`}
              title="Aumentar quantidade"
              onClick={() => onQuantityChange(Math.min(10, quantity + 1))}
              disabled={quantity >= 10 || isOrdering}
              data-testid={`quantity-increase-${product.id}`}
            ><Plus size={15} /></button>
          </div>
          <button
            className="button button-order"
            type="button"
            onClick={() => onOrder(product)}
            disabled={isOrdering}
            data-testid={`order-${product.id}`}
          >
            <span>{isOrdering ? 'Enviando...' : 'Pedir'}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </article>
  )
}

function Catalog({ username, onLogout, onOrder }) {
  const [products, setProducts] = useState([])
  const [quantities, setQuantities] = useState({})
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [orderingProduct, setOrderingProduct] = useState(null)

  async function loadProducts() {
    setError('')
    setIsLoading(true)
    try {
      const response = await fetch('/api/products', { credentials: 'include' })
      const items = await readResponse(response)
      setProducts(items)
      setQuantities(Object.fromEntries(items.map((item) => [item.id, 1])))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadProducts()
  }, [])

  async function placeOrder(product) {
    setError('')
    setOrderingProduct(product.id)
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ product_id: product.id, quantity: quantities[product.id] }),
      })
      onOrder({ ...await readResponse(response), description: product.description })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setOrderingProduct(null)
    }
  }

  return (
    <main className="store-page" data-testid="product-list">
      <header className="store-topbar">
        <Brand compact />
        <div className="topbar-right">
          <span className="member-name"><span className="member-dot" /> OLÁ, {username}</span>
          <button className="icon-button logout-button" type="button" onClick={onLogout} aria-label="Sair" title="Sair" data-testid="logout">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <section className="catalog-intro">
        <div>
          <span className="eyebrow"><span className="eyebrow-dot" /> ESCOLHAS DA FOLHA</span>
          <h1>Um pouco de <em>inspiração.</em></h1>
        </div>
        <p>Coisas bonitas e úteis, prontas para acompanhar<br className="desktop-break" /> as suas próximas ideias.</p>
      </section>

      <div className="catalog-rule">
        <span>NOSSA SELEÇÃO</span>
        <span>{isLoading ? '...' : `${String(products.length).padStart(2, '0')} ITENS`}</span>
      </div>

      {error && (
        <div className="status-message error-message" role="alert" data-testid="catalog-error">
          <span>{error}</span>
          <button className="text-button" type="button" onClick={loadProducts}>Tentar novamente</button>
        </div>
      )}

      {isLoading ? (
        <div className="loading-state" role="status" data-testid="products-loading">
          <span className="loading-mark"><PenLine size={22} /></span>
          <span>Carregando a seleção...</span>
        </div>
      ) : products.length > 0 ? (
        <div className="product-grid">
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              index={index}
              quantity={quantities[product.id] || 1}
              onQuantityChange={(quantity) => setQuantities((current) => ({ ...current, [product.id]: quantity }))}
              onOrder={placeOrder}
              isOrdering={orderingProduct === product.id}
            />
          ))}
        </div>
      ) : !error ? (
        <div className="empty-state" data-testid="products-empty">A seleção está vazia por enquanto.</div>
      ) : null}

      <footer className="store-footer">
        <Brand compact />
        <span>OBJETOS PARA ESCREVER, CRIAR E GUARDAR.</span>
        <span>BRASIL · 2024</span>
      </footer>
      {orderingProduct && <span className="visually-hidden" role="status">Enviando pedido</span>}
    </main>
  )
}

function Confirmation({ order, onBack }) {
  const art = productArt[order.product_id] || productArt[1]
  return (
    <main className="confirmation-page" data-testid="order-confirmation">
      <header className="store-topbar"><Brand compact /></header>
      <section className="confirmation-layout">
        <div className="confirmation-main">
          <span className="confirmation-check"><Check size={26} strokeWidth={2.5} /></span>
          <span className="eyebrow"><span className="eyebrow-dot" /> PEDIDO CONFIRMADO · Nº {String(order.id).padStart(5, '0')}</span>
          <h1>Feito. A sua<br /><em>ideia já tem forma.</em></h1>
          <p className="confirmation-copy">O seu pedido foi recebido com cuidado.</p>
          <button className="button button-dark back-button" type="button" onClick={onBack} data-testid="back-to-products">
            <ArrowLeft size={17} />
            <span>Voltar à seleção</span>
          </button>
        </div>
        <aside className="order-summary">
          <div className={`summary-image ${art.className}`}>
            <img src={art.image} alt={order.product_name} />
          </div>
          <div className="summary-details">
            <span className="summary-label">RESUMO DO PEDIDO</span>
            <div className="summary-product"><span>{order.product_name}</span><span>{formatPrice(order.total_cents)}</span></div>
            <p>{order.description}</p>
            <div className="summary-divider" />
            <div className="summary-total"><span>Quantidade</span><span>{String(order.quantity).padStart(2, '0')}</span></div>
            <div className="summary-total total-line"><span>Total</span><strong>{formatPrice(order.total_cents)}</strong></div>
          </div>
          <div className="summary-stamp"><ShoppingBag size={17} /><span>FOLHA · OBRIGADO</span></div>
        </aside>
      </section>
      <footer className="store-footer">
        <Brand compact />
        <span>OBJETOS PARA ESCREVER, CRIAR E GUARDAR.</span>
        <span>BRASIL · 2024</span>
      </footer>
    </main>
  )
}

export default function App() {
  const [username, setUsername] = useState('')
  const [order, setOrder] = useState(null)

  if (order) {
    return <Confirmation order={order} onBack={() => setOrder(null)} />
  }
  if (!username) {
    return <Login onLogin={setUsername} />
  }
  return (
    <Catalog
      username={username}
      onLogout={() => setUsername('')}
      onOrder={setOrder}
    />
  )
}