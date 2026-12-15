.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara809 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara809 demo

grafico:
	./bin/ara809 grafico assets/grafico.svg

serve:
	./bin/ara809 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara809 grafico /tmp/ara809-grafico-check.svg
	diff assets/grafico.svg /tmp/ara809-grafico-check.svg
	./bin/ara809 demo > /dev/null

clean:
	rm -rf node_modules dist
