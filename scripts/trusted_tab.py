"""Unmanaged Chrome target for real visibility, audio and animation tests."""
from contextlib import contextmanager
import json
import time


@contextmanager
def trusted_tab(browser, pump):
    # Managed Playwright tabs keep focus emulation on. Use a clean unmanaged
    # target to observe Chrome's trusted visibility events during a real switch.
    session=browser.new_browser_cdp_session()
    send=session.send
    context=send('Target.createBrowserContext')['browserContextId']
    tab={'url':'about:blank','browserContextId':context}
    first=send('Target.createTarget',tab)['targetId']
    target=send('Target.attachToTarget',{'targetId':first})['sessionId']
    results={}

    def receive(event):
        payload=json.loads(event['message'])
        if 'id' in payload:
            results[payload['id']]=payload

    session.on('Target.receivedMessageFromTarget',receive)

    def call(method, **params):
        command=json.dumps({'id':1,'method':method,'params':params})
        send('Target.sendMessageToTarget',{'sessionId':target,'message':command})
        deadline=time.monotonic()+15
        while 1 not in results:
            assert time.monotonic()<deadline, method
            pump.wait_for_timeout(10)
        answer=results.pop(1)
        assert 'result' in answer, answer
        return answer['result']

    def read(expr):
        reply=call('Runtime.evaluate',expression=expr,returnByValue=True)
        assert 'exceptionDetails' not in reply, reply
        return reply['result'].get('value')

    def wait(expr):
        deadline=time.monotonic()+50
        while not read(expr):
            assert time.monotonic()<deadline, expr
            pump.wait_for_timeout(80)

    try:
        call('Page.enable')
        def switch(hidden):
            if hidden:
                identity=send('Target.createTarget',tab)['targetId']
            else:
                identity=first
            send('Target.activateTarget',{'targetId':identity})
        yield call, read, wait, switch
    finally:
        send('Target.disposeBrowserContext',{'browserContextId':context})
        session.detach()
