import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  KeyRound,
  LogOut,
  Package,
  Smartphone,
  Tag,
  User,
  Users,
  Wrench,
  MonitorSmartphone,
  Power,
  Shield,
  X,
} from 'lucide-react';
import { IosAccentIconSquircle } from '../ui/IosAccentIconSquircle';
import { SYSTEM_NOTIFICATIONS_ICON } from '../../constants/systemNotificationsIcon';
import {
  AJUSTES_CATEGORIES,
  AJUSTES_ITEMS,
  ajustesItemsForCategory,
  groupAjustesItemsBySection,
  type AjustesCategoryId,
  type AjustesItemId,
  type AjustesItemMeta,
} from '../../utils/ajustesCatalog';
import { AjustesPcLayoutProvider, ajustesPcShellClass } from './AjustesPcLayoutContext';

export type AjustesVisibility = {
  perfil: boolean;
  usuarios: boolean;
  sair: boolean;
  senhas: boolean;
  central_seguranca: boolean;
  servicos_oficina: boolean;
  checklists_patio: boolean;
  painel_tv: boolean;
  lab_tipos: boolean;
  lab_rapidos: boolean;
  orcamentos_prefs: boolean;
  notificacoes_sistema: boolean;
  tema: boolean;
  dispositivos_conectados: boolean;
  dispositivo: boolean;
  etiquetas: boolean;
  rda_ligado: boolean;
  memoria_rda: boolean;
  inteligencia_operacional: boolean;
  gestao_patio_rda: boolean;
  lab_estoque_rda: boolean;
  monitoramento_proativo_rda: boolean;
  produtividade_rda: boolean;
};

export type AjustesHubPanelProps = {
  desktopShell?: boolean;
  /** Título dinâmico do item Perfil (admin / técnico / usuário). */
  perfilTitle: string;
  perfilSubtitle: string;
  perfilIconSrc?: string | null;
  visibility: AjustesVisibility;
  onOpenItem: (id: AjustesItemId) => void;
  onClose?: () => void;
};

function itemIcon(item: AjustesItemMeta, perfilIconSrc?: string | null) {
  if (item.id === 'perfil') {
    if (perfilIconSrc) {
      return (
        <IosAccentIconSquircle variant="row" strokeWidth={2.2}>
          <img src={perfilIconSrc} alt="" className="h-full w-full object-cover" />
        </IosAccentIconSquircle>
      );
    }
    if (item.iconSrc) {
      return (
        <IosAccentIconSquircle variant="row" strokeWidth={2.2}>
          <img src={item.iconSrc} alt="" className="h-full w-full object-cover" />
        </IosAccentIconSquircle>
      );
    }
    return (
      <IosAccentIconSquircle variant="row" strokeWidth={2.2}>
        <User />
      </IosAccentIconSquircle>
    );
  }
  if (item.id === 'notificacoes_sistema') {
    return (
      <IosAccentIconSquircle variant="row" strokeWidth={2.2}>
        <img src={SYSTEM_NOTIFICATIONS_ICON} alt="" className="h-full w-full object-cover" />
      </IosAccentIconSquircle>
    );
  }
  if (item.iconSrc) {
    return (
      <IosAccentIconSquircle variant="row" strokeWidth={2.2}>
        <img src={item.iconSrc} alt="" className="h-full w-full object-cover" />
      </IosAccentIconSquircle>
    );
  }
  const fallback = item.iconFallback;
  const node =
    fallback === 'logout' ? (
      <LogOut className="text-red-500 dark:text-red-400" />
    ) : fallback === 'users' ? (
      <Users />
    ) : fallback === 'key' ? (
      <KeyRound />
    ) : fallback === 'shield' ? (
      <Shield />
    ) : fallback === 'wrench' ? (
      <Wrench />
    ) : fallback === 'package' ? (
      <Package />
    ) : fallback === 'monitor' ? (
      <MonitorSmartphone />
    ) : fallback === 'devices' ? (
      <Smartphone />
    ) : fallback === 'tag' ? (
      <Tag />
    ) : fallback === 'power' ? (
      <Power className="text-emerald-600 dark:text-emerald-400" />
    ) : fallback === 'external' ? (
      <ExternalLink />
    ) : (
      <User />
    );
  return (
    <IosAccentIconSquircle variant="row" strokeWidth={2.2}>
      {node}
    </IosAccentIconSquircle>
  );
}

function AjustesRow({
  item,
  title,
  subtitle,
  perfilIconSrc,
  onActivate,
}: {
  item: AjustesItemMeta;
  title: string;
  subtitle: string;
  perfilIconSrc?: string | null;
  onActivate: () => void;
}) {
  const content = (
    <>
      <span className="ajustes-hub-row__icon">{itemIcon(item, perfilIconSrc)}</span>
      <span className="ajustes-hub-row__copy">
        <span className={`ajustes-hub-row__title${item.danger ? ' ajustes-hub-row__title--danger' : ''}`}>
          {title}
        </span>
        <span className="ajustes-hub-row__subtitle">{subtitle}</span>
      </span>
      {item.kind === 'external' ? (
        <ExternalLink className="ajustes-hub-row__chevron" />
      ) : (
        <ChevronRight className="ajustes-hub-row__chevron" />
      )}
    </>
  );

  const className = `ajustes-pc-row ajustes-hub-row${item.danger ? ' ajustes-hub-row--danger' : ''}`;

  if (item.kind === 'external' && item.externalHref) {
    return (
      <a href={item.externalHref} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    );
  }

  return (
    <button type="button" onClick={onActivate} className={className}>
      {content}
    </button>
  );
}

function SearchField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        Buscar configuração
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar"
        className="ajustes-hub-search"
        autoComplete="off"
      />
    </>
  );
}

export function AjustesHubPanel({
  desktopShell = false,
  perfilTitle,
  perfilSubtitle,
  perfilIconSrc,
  visibility,
  onOpenItem,
  onClose,
}: AjustesHubPanelProps) {
  const visibleCategories = useMemo(() => {
    return AJUSTES_CATEGORIES.filter((cat) =>
      ajustesItemsForCategory(cat.id).some((item) => visibility[item.id])
    );
  }, [visibility]);

  const [activeCategoryId, setActiveCategoryId] = useState<AjustesCategoryId | null>(null);
  /** Mobile: lista de categorias vs. detalhe da categoria. */
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (visibleCategories.length === 0) {
      setActiveCategoryId(null);
      return;
    }
    setActiveCategoryId((prev) => {
      if (prev && visibleCategories.some((c) => c.id === prev)) return prev;
      return visibleCategories[0].id;
    });
  }, [visibleCategories]);

  const activeCategory =
    visibleCategories.find((c) => c.id === activeCategoryId) ?? visibleCategories[0] ?? null;

  const resolveTitle = (item: AjustesItemMeta) =>
    item.id === 'perfil' ? perfilTitle : item.title;
  const resolveSubtitle = (item: AjustesItemMeta) =>
    item.id === 'perfil' ? perfilSubtitle : item.subtitle;

  const useSplitLayout = desktopShell;
  const q = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const source = q
      ? AJUSTES_ITEMS.filter((item) => visibility[item.id])
      : activeCategory
        ? ajustesItemsForCategory(activeCategory.id).filter((item) => visibility[item.id])
        : [];

    if (!q) return source;
    return source.filter((item) => {
      const title = item.id === 'perfil' ? perfilTitle : item.title;
      const subtitle = item.id === 'perfil' ? perfilSubtitle : item.subtitle;
      const hay = `${title} ${subtitle} ${item.section ?? ''} ${item.id}`.toLowerCase();
      return hay.split(/[^a-z0-9à-ú]+/i).some((word) => word.startsWith(q));
    });
  }, [q, activeCategory, visibility, perfilTitle, perfilSubtitle]);

  const itemGroups = useMemo(() => {
    if (q) {
      return filteredItems.length
        ? [{ section: 'Resultados' as string | null, items: filteredItems }]
        : [];
    }
    if (!activeCategory) return [];
    const groups = groupAjustesItemsBySection(filteredItems);
    if (groups.length === 1 && groups[0].section === null) {
      return [{ section: activeCategory.label, items: groups[0].items }];
    }
    return groups.map((g) => ({
      section: g.section ?? activeCategory.label,
      items: g.items,
    }));
  }, [filteredItems, q, activeCategory]);

  const categoryNav = (
    <nav
      className={useSplitLayout ? 'ajustes-pc-nav ajustes-hub-nav' : 'ajustes-hub-nav ajustes-hub-nav--touch'}
      aria-label="Categorias de ajustes"
    >
      {useSplitLayout ? <p className="ajustes-hub-nav__title">Ajustes</p> : null}
      {useSplitLayout ? (
        <SearchField id="ajustes-pc-search" value={searchQuery} onChange={setSearchQuery} />
      ) : null}
      {!q || useSplitLayout
        ? visibleCategories.map((cat) => {
            const selected = !q && activeCategory?.id === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategoryId(cat.id);
                  setSearchQuery('');
                  if (!useSplitLayout) setMobileShowDetail(true);
                }}
                className={`ajustes-pc-nav-item ajustes-hub-nav__item${
                  selected && useSplitLayout ? ' is-selected' : ''
                }`}
                aria-current={selected && useSplitLayout ? 'page' : undefined}
              >
                <span className="ajustes-hub-nav__icon">
                  <img src={cat.iconSrc} alt="" />
                </span>
                <span className="ajustes-hub-nav__copy">
                  <span className="ajustes-hub-nav__label">{cat.label}</span>
                  {!useSplitLayout ? <span className="ajustes-hub-nav__hint">{cat.hint}</span> : null}
                </span>
                {!useSplitLayout ? <ChevronRight className="ajustes-hub-row__chevron" /> : null}
              </button>
            );
          })
        : null}
    </nav>
  );

  const renderItemList = (items: AjustesItemMeta[]) => (
    <div className="ajustes-hub-group">
      {items.map((item) => (
        <AjustesRow
          key={item.id}
          item={item}
          title={resolveTitle(item)}
          subtitle={resolveSubtitle(item)}
          perfilIconSrc={perfilIconSrc}
          onActivate={() => onOpenItem(item.id)}
        />
      ))}
    </div>
  );

  const detailTitle = q ? 'Busca' : activeCategory?.label ?? 'Ajustes';

  const detailPane = activeCategory || q ? (
    <div className="ajustes-hub-detail">
      {useSplitLayout ? (
        <div className="ajustes-hub-toolbar">
          <h2 className="ajustes-hub-toolbar__title">{detailTitle}</h2>
          {onClose ? (
            <button type="button" className="ajustes-hub-close" aria-label="Fechar" onClick={onClose}>
              <X className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="ajustes-hub-toolbar ajustes-hub-toolbar--touch">
            <button
              type="button"
              onClick={() => {
                setMobileShowDetail(false);
                setSearchQuery('');
              }}
              className="ajustes-hub-back"
              aria-label="Voltar às categorias"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h2 className="ajustes-hub-toolbar__title">{detailTitle}</h2>
          </div>
          <div className="ajustes-hub-touch-search">
            <SearchField id="ajustes-touch-search-detail" value={searchQuery} onChange={setSearchQuery} />
          </div>
        </>
      )}

      <div className={useSplitLayout ? 'ajustes-pc-scroll ajustes-hub-scroll' : 'ajustes-hub-scroll'}>
        {itemGroups.length === 0 ? (
          <div className="ajustes-pc-empty ajustes-hub-empty">
            {q
              ? `Nenhuma configuração encontrada para “${searchQuery.trim()}”.`
              : 'Nenhum item disponível nesta categoria.'}
          </div>
        ) : (
          itemGroups.map((group) => (
            <section key={group.section ?? 'default'} className="ajustes-pc-section ajustes-hub-section">
              {group.section && (q || group.section !== detailTitle) ? (
                <p className="ajustes-pc-section-title ajustes-hub-section__title">{group.section}</p>
              ) : null}
              {renderItemList(group.items)}
            </section>
          ))
        )}
      </div>
    </div>
  ) : (
    <div className="ajustes-pc-empty ajustes-hub-empty">Nenhuma categoria disponível para o seu perfil.</div>
  );

  const frame = useSplitLayout ? (
    <div className={ajustesPcShellClass(true, 'ajustes-pc-frame ajustes-hub-frame')}>
      {categoryNav}
      {detailPane}
    </div>
  ) : (
    <div className="ajustes-hub-frame ajustes-hub-frame--touch">
      {!mobileShowDetail && !q ? (
        <>
          <div className="ajustes-hub-touch-search">
            <SearchField
              id="ajustes-touch-search"
              value={searchQuery}
              onChange={(value) => {
                setSearchQuery(value);
                if (value.trim()) setMobileShowDetail(true);
              }}
            />
          </div>
          {categoryNav}
        </>
      ) : (
        detailPane
      )}
    </div>
  );

  return <AjustesPcLayoutProvider value={useSplitLayout}>{frame}</AjustesPcLayoutProvider>;
}
