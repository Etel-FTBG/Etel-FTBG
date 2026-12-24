<?php
/**
 * E0: one menu for Display size, Help, ETEL apps and ETEL AI, in the header
 * (or the panel sidebar) instead of four floating buttons over the content.
 * The shared scripts are not changed: the apps and AI buttons are hidden by
 * market-e0.css and market-e0.js presses them from the menu.
 */
use App\Core\View;

if (!function_exists('eg_more_button')) {
    function eg_more_icon(string $name): string
    {
        return '<svg class="eg-ico" aria-hidden="true"><use href="/delivery/img/etel-icons.svg#i-' . $name . '"/></svg>';
    }

    function eg_more_button(string $class, bool $withText = false): string
    {
        $label = e(t('menu.more'));
        return '<button type="button" class="' . e($class) . ' eg-more-btn" data-eg-more aria-haspopup="dialog" aria-controls="eg-more" aria-label="' . $label . '">'
             . eg_more_icon('menu') . ($withText ? '<span>' . $label . '</span>' : '') . '</button>';
    }

    function eg_more_sheet(string $extra = ''): string
    {
        $item = function (string $attrs, string $icon, string $key, string $tag = 'button'): string {
            $open = $tag === 'a' ? '<a ' : '<button type="button" ';
            return $open . $attrs . ' class="eg-more-item">' . eg_more_icon($icon) . '<span>' . e(t($key)) . '</span></' . $tag . '>';
        };
        return '<script>window.ETEL_NO_HELP_FAB = true;</script>'
             . '<div id="eg-more" role="dialog" aria-modal="true" aria-label="' . e(t('menu.more')) . '" hidden>'
             . '<div class="eg-more-sheet">'
             . '<div class="eg-more-head"><strong>' . e(t('menu.more')) . '</strong>'
             . '<button type="button" class="eg-more-x" data-eg-close aria-label="' . e(t('menu.close')) . '">' . eg_more_icon('x') . '</button></div>'
             . $item('data-etel-display-open', 'sliders', 'menu.display')
             . $item('href="/delivery/help/?app=gebeya"', 'help', 'menu.help', 'a')
             . $item('data-eg-apps', 'grid', 'menu.apps')
             . $item('data-eg-ai', 'message', 'menu.ai_soon')
             . $item('data-eg-lang', 'globe', 'menu.language')
             . $item('data-etel-theme-toggle', 'moon', 'menu.theme')
             . $extra
             . '</div></div>'
             . '<script src="' . View::asset('js/market-e0.js') . '?v=2" defer></script>';
    }
}
