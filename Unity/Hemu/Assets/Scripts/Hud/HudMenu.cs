namespace Hemu
{
    // No Unity state here. Mouse, Enter and Esc use the same menu transitions.
    internal sealed class HudMenu
    {
        internal enum Page { Playing, Title, Pause, Defeat, Victory, Preferences, Guide, Confirm }
        internal enum Item
        {
            Start, Resume, Revive, Restart, Guide, Preferences, Quit,
            Quality, Audio, Shake, Display, Back, Cancel, Erase
        }

        static readonly Item[] Empty = new Item[0];
        static readonly Item[] Title = { Item.Start, Item.Guide, Item.Preferences, Item.Quit };
        static readonly Item[] Continue = { Item.Start, Item.Restart, Item.Guide, Item.Preferences, Item.Quit };
        static readonly Item[] Pause = { Item.Resume, Item.Guide, Item.Preferences, Item.Restart, Item.Quit };
        static readonly Item[] Defeat = { Item.Revive, Item.Guide, Item.Restart, Item.Quit };
        static readonly Item[] Victory = { Item.Restart, Item.Quit };
        static readonly Item[] Preferences = { Item.Quality, Item.Audio, Item.Shake, Item.Display, Item.Back };
        static readonly Item[] Guide = { Item.Back };
        static readonly Item[] Confirm = { Item.Cancel, Item.Erase };

        internal Page Screen { get; private set; }
        internal int Selection { get; private set; }
        internal Item[] Rows { get; private set; } = Empty;
        Page root;
        int parentSelection;
        bool saved;

        internal void Sync(bool started, bool paused, bool dead, bool victory, bool hasSave)
        {
            Page next = !started ? Page.Title : victory ? Page.Victory :
                dead ? Page.Defeat : paused ? Page.Pause : Page.Playing;
            if (root == next && (next != Page.Title || hasSave == saved)) return;
            root = next;
            saved = hasSave;
            Open(root, 0);
        }

        void Open(Page page, int selected)
        {
            Screen = page;
            Selection = selected;
            switch (page)
            {
                case Page.Title: Rows = saved ? Continue : Title; break;
                case Page.Pause: Rows = Pause; break;
                case Page.Defeat: Rows = Defeat; break;
                case Page.Victory: Rows = Victory; break;
                case Page.Preferences: Rows = Preferences; break;
                case Page.Guide: Rows = Guide; break;
                case Page.Confirm: Rows = Confirm; break;
                default: Rows = Empty; break;
            }
        }

        internal void Select(int index)
        {
            if (index >= 0 && index < Rows.Length) Selection = index;
        }

        internal void Move(int step)
        {
            if (Rows.Length != 0) Select((Selection + step + Rows.Length) % Rows.Length);
        }

        internal bool Back()
        {
            if (Screen == root) return false;
            Open(root, parentSelection);
            return true;
        }

        internal Item? Activate()
        {
            if (Rows.Length == 0) return null;
            Item action = Rows[Selection];
            parentSelection = Screen == root ? Selection : parentSelection;
            switch (action)
            {
                case Item.Restart: Open(Page.Confirm, 0); break;
                case Item.Preferences: Open(Page.Preferences, 0); break;
                case Item.Guide: Open(Page.Guide, 0); break;
                case Item.Back:
                case Item.Cancel: Back(); break;
                default: return action;
            }
            return null;
        }
    }
}
