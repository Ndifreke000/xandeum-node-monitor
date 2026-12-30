import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { useAlertState } from '@/hooks/useAlerts';
import { useBookmarks } from '@/hooks/useBookmarks';
import { alertsService } from '@/services/alerts';
import { Bell, CheckCircle, Send, Star } from 'lucide-react';

const SEVERITY = { critical: 'bg-red-600', major: 'bg-orange-600', minor: 'bg-yellow-600' };

export function AlertsPanel() {
  const { rules, history, telegram } = useAlertState();
  const { watched } = useBookmarks();
  const { toast } = useToast();
  const [token, setToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [isSending, setIsSending] = useState(false);

  const connect = async () => {
    setIsSending(true);
    alertsService.setTelegram({ token: token.trim(), chatId: chatId.trim() });
    const sent = await alertsService.sendTelegram('Xandeum Node Monitor is connected. New alerts will arrive here while the site is open.');
    setIsSending(false);
    if (!sent) alertsService.setTelegram(null);
    toast(
      sent
        ? { title: 'Telegram connected', description: 'A test message was sent to your chat.' }
        : { title: 'Telegram did not accept the message', description: 'Check the bot token and chat ID.', variant: 'destructive' },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Alerts
        </CardTitle>
        <CardDescription>
          Rules run every 30 seconds while this site is open in a tab. Nothing is checked after you close it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="history" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="rules">Rules</TabsTrigger>
            <TabsTrigger value="telegram">Telegram</TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="space-y-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Star className="h-4 w-4" />
              {watched.size === 0
                ? 'Checking every node. Star nodes to be told only about those.'
                : `Checking only the ${watched.size} ${watched.size === 1 ? 'node' : 'nodes'} you starred.`}
            </p>
            {history.length === 0 ? (
              <p className="text-center py-8 text-sm text-muted-foreground">No alerts yet</p>
            ) : (
              <ScrollArea className="h-80">
                <div className="space-y-2 pr-3">
                  {history.map((alert) => (
                    <div key={alert.id} className="p-3 border rounded-lg space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={`${SEVERITY[alert.severity]} text-white`}>{alert.severity}</Badge>
                        <span className="font-medium text-sm">{alert.title}</span>
                        <span className="ml-auto text-xs text-muted-foreground">{new Date(alert.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-sm text-muted-foreground break-words">{alert.message}</p>
                      {alert.telegram !== 'off' && (
                        <p className="text-xs text-muted-foreground">Telegram: {alert.telegram}</p>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          <TabsContent value="rules" className="space-y-3">
            {rules.map((rule) => (
              <div key={rule.id} className="flex items-center justify-between gap-3 p-3 border rounded-lg">
                <Label htmlFor={`rule-${rule.id}`} className="space-y-1 font-normal cursor-pointer">
                  <span className="block font-medium">{rule.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {rule.severity}, repeats for the same node after {rule.cooldown} minutes
                  </span>
                </Label>
                <Switch
                  id={`rule-${rule.id}`}
                  checked={rule.enabled}
                  onCheckedChange={(enabled) => alertsService.setRuleEnabled(rule.id, enabled)}
                />
              </div>
            ))}
          </TabsContent>

          <TabsContent value="telegram" className="space-y-4">
            {telegram ? (
              <div className="flex items-center justify-between gap-3 p-3 border rounded-lg">
                <span className="flex items-center gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Connected. Alerts about live data go to your chat.
                </span>
                <Button size="sm" variant="outline" onClick={() => alertsService.setTelegram(null)}>Disconnect</Button>
              </div>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void connect();
                }}
              >
                <div className="space-y-2">
                  <Label htmlFor="telegram-token">Bot token</Label>
                  <Input id="telegram-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telegram-chat">Chat ID</Label>
                  <Input id="telegram-chat" autoComplete="off" value={chatId} onChange={(e) => setChatId(e.target.value)} />
                </div>
                <Button type="submit" className="gap-2" disabled={!token.trim() || !chatId.trim() || isSending}>
                  <Send className="h-4 w-4" />
                  {isSending ? 'Sending a test...' : 'Connect and send a test'}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Create a bot with BotFather in Telegram to get a token. The token stays in this tab, goes only to
                  Telegram, and is forgotten when you close the tab.
                </p>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
